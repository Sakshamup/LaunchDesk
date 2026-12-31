"""Integration tests for LaunchDesk MCP Server over Streamable HTTP transport."""

from __future__ import annotations

import json
import socket
import threading
import time
import unittest
from typing import Any

import anyio
import httpx2
import uvicorn
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

from backend.app.core.config import Settings
from backend.app.db.connection import DatabaseManager
from backend.app.main import create_app


def _find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def _parse_tool_json(result: Any) -> dict[str, Any]:
    assert not result.is_error, f"Unexpected tool error: {result.content}"
    text = result.content[0].text
    return json.loads(text)


class TestLaunchDeskMCPServer(unittest.TestCase):
    """End-to-end Streamable HTTP tests using the official MCP Python client."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.port = _find_free_port()
        cls.token = "test-mcp-secret-token"
        cls.base_url = f"http://127.0.0.1:{cls.port}"
        cls.mcp_url = f"{cls.base_url}/mcp/"

        cls.db_manager = DatabaseManager(":memory:")
        cls.settings = Settings(
            database_url=":memory:",
            base_url=cls.base_url,
            mcp_auth_token=cls.token,
        )
        cls.app = create_app(settings=cls.settings, db_manager=cls.db_manager)

        config = uvicorn.Config(
            cls.app,
            host="127.0.0.1",
            port=cls.port,
            log_level="error",
        )
        cls.server = uvicorn.Server(config)
        cls.thread = threading.Thread(target=cls.server.run, daemon=True)
        cls.thread.start()

        # Wait for server to bind and accept connections
        deadline = time.time() + 10.0
        while time.time() < deadline:
            try:
                resp = httpx2.get(f"{cls.base_url}/api/health", timeout=1.0)
                if resp.status_code == 200:
                    break
            except Exception:
                time.sleep(0.1)
        else:
            raise RuntimeError("Timed out waiting for uvicorn test server to start.")

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.should_exit = True
        cls.thread.join(timeout=5.0)

    def test_mcp_public_discovery_without_token_and_protected_tool_call(self) -> None:
        async def _discover_without_token() -> None:
            # A, B, C, G: initialize, notifications/initialized, ping, and tools/list
            # all succeed without an Authorization header via Streamable HTTP
            async with streamable_http_client(self.mcp_url) as (read_stream, write_stream):
                async with ClientSession(read_stream, write_stream) as session:
                    init_res = await session.initialize()
                    self.assertEqual(init_res.server_info.name, "LaunchDesk")

                    await session.send_ping()

                    tools_result = await session.list_tools()
                    tool_names = {t.name for t in tools_result.tools}
                    self.assertEqual(
                        tool_names,
                        {
                            "create_campaign",
                            "list_campaigns",
                            "get_campaign",
                            "update_campaign",
                            "publish_campaign",
                            "delete_campaign",
                        },
                    )

        anyio.run(_discover_without_token)

        # D: tools/call without token returns HTTP 401
        no_auth = httpx2.post(
            self.mcp_url,
            json={
                "jsonrpc": "2.0",
                "id": 2,
                "method": "tools/call",
                "params": {"name": "list_campaigns", "arguments": {}},
            },
            timeout=5.0,
        )
        self.assertEqual(no_auth.status_code, 401)

        # E: tools/call with invalid token returns HTTP 401
        bad_auth = httpx2.post(
            self.mcp_url,
            headers={"Authorization": "Bearer wrong-token"},
            json={
                "jsonrpc": "2.0",
                "id": 3,
                "method": "tools/call",
                "params": {"name": "list_campaigns", "arguments": {}},
            },
            timeout=5.0,
        )
        self.assertEqual(bad_auth.status_code, 401)

        # Malformed JSON-RPC returns HTTP 400 safely
        malformed = httpx2.post(
            self.mcp_url,
            content=b"{not-valid-json",
            headers={"Content-Type": "application/json"},
            timeout=5.0,
        )
        self.assertEqual(malformed.status_code, 400)

    def test_mcp_streamable_http_full_campaign_lifecycle(self) -> None:
        async def _run() -> None:
            http_client = httpx2.AsyncClient(
                headers={"Authorization": f"Bearer {self.token}"},
                timeout=15.0,
            )
            async with http_client:
                async with streamable_http_client(
                    self.mcp_url,
                    http_client=http_client,
                ) as (read_stream, write_stream):
                    async with ClientSession(read_stream, write_stream) as session:
                        await session.initialize()

                        # 1. Tool discovery
                        tools_result = await session.list_tools()
                        tool_names = {t.name for t in tools_result.tools}
                        self.assertEqual(
                            tool_names,
                            {
                                "create_campaign",
                                "list_campaigns",
                                "get_campaign",
                                "update_campaign",
                                "publish_campaign",
                                "delete_campaign",
                            },
                        )

                        # 2. create_campaign
                        created_res = await session.call_tool(
                            "create_campaign",
                            {
                                "title": "Claude Spring Launch",
                                "business_name": "Bloom Studio",
                                "campaign_type": "product_launch",
                                "description": "Fresh floral arrangements for spring.",
                                "offer_details": "15% off first bouquet",
                                "call_to_action": "Order Now",
                                "start_date": "2026-04-01",
                                "end_date": "2026-04-30",
                                "public_slug": "claude-spring-launch",
                                "cover_image": "coffee-cafe",
                            },
                        )
                        created_data = _parse_tool_json(created_res)
                        campaign_id = created_data["campaign"]["id"]
                        self.assertEqual(created_data["campaign"]["status"], "draft")
                        self.assertEqual(created_data["campaign"]["cover_image"], "coffee-cafe")

                        # 3. list_campaigns
                        list_res = await session.call_tool("list_campaigns", {})
                        list_data = _parse_tool_json(list_res)
                        self.assertGreaterEqual(list_data["count"], 1)
                        self.assertTrue(
                            any(c["id"] == campaign_id for c in list_data["campaigns"])
                        )

                        # 4. get_campaign
                        get_res = await session.call_tool(
                            "get_campaign",
                            {"campaign_id": campaign_id},
                        )
                        get_data = _parse_tool_json(get_res)
                        self.assertEqual(get_data["campaign"]["title"], "Claude Spring Launch")
                        self.assertIsNone(get_data["public_url"])

                        # 5. update_campaign
                        upd_res = await session.call_tool(
                            "update_campaign",
                            {
                                "campaign_id": campaign_id,
                                "title": "Claude Spring Launch Deluxe",
                                "offer_details": "20% off first bouquet",
                                "cover_image": "bakery-dessert",
                            },
                        )
                        upd_data = _parse_tool_json(upd_res)
                        self.assertEqual(
                            upd_data["campaign"]["title"],
                            "Claude Spring Launch Deluxe",
                        )
                        self.assertEqual(
                            upd_data["campaign"]["cover_image"],
                            "bakery-dessert",
                        )

                        # 6. publish_campaign
                        pub_res = await session.call_tool(
                            "publish_campaign",
                            {"campaign_id": campaign_id},
                        )
                        pub_data = _parse_tool_json(pub_res)
                        self.assertEqual(pub_data["campaign"]["status"], "published")
                        self.assertEqual(
                            pub_data["public_url"],
                            f"{self.base_url}/c/claude-spring-launch",
                        )

                        # Verify public REST API exposes the published campaign
                        public_api_resp = httpx2.get(
                            f"{self.base_url}/api/public/campaigns/claude-spring-launch",
                            timeout=5.0,
                        )
                        self.assertEqual(public_api_resp.status_code, 200)
                        self.assertEqual(
                            public_api_resp.json()["title"],
                            "Claude Spring Launch Deluxe",
                        )

                        # 7. Validation error returns isError=True cleanly
                        bad_res = await session.call_tool(
                            "create_campaign",
                            {
                                "title": "   ",
                                "business_name": "Bloom Studio",
                                "campaign_type": "promo",
                                "description": "Desc",
                                "offer_details": "Offer",
                                "call_to_action": "Go",
                            },
                        )
                        self.assertTrue(bad_res.is_error)

                        # 8. delete_campaign
                        del_res = await session.call_tool(
                            "delete_campaign",
                            {"campaign_id": campaign_id},
                        )
                        del_data = _parse_tool_json(del_res)
                        self.assertTrue(del_data["deleted"])

                        missing_res = await session.call_tool(
                            "get_campaign",
                            {"campaign_id": campaign_id},
                        )
                        self.assertTrue(missing_res.is_error)

        anyio.run(_run)


if __name__ == "__main__":
    unittest.main()
