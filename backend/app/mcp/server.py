"""Official Python MCP SDK server for LaunchDesk using Streamable HTTP transport."""

from __future__ import annotations

import json
import logging
import secrets
from typing import Annotated, Any

from mcp.server.mcpserver import MCPServer
from mcp.server.transport_security import TransportSecuritySettings
from pydantic import Field, ValidationError as PydanticValidationError
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from backend.app.core.config import Settings
from backend.app.core.cover_library import VALID_COVER_IDS
from backend.app.core.exceptions import DatabaseError, LaunchDeskError
from backend.app.db.connection import DatabaseManager
from backend.app.models.campaign import CampaignStatus
from backend.app.repositories.campaign_repository import SQLiteCampaignRepository
from backend.app.schemas.campaign import CampaignCreate, CampaignUpdate
from backend.app.services.campaign_service import CampaignService

logger = logging.getLogger(__name__)


PUBLIC_DISCOVERY_METHODS = frozenset(
    {
        "initialize",
        "notifications/initialized",
        "ping",
        "tools/list",
    }
)
DEFAULT_MAX_MCP_BODY_BYTES = 1_048_576  # 1 MiB


class MCPBearerAuthMiddleware:
    """ASGI middleware enforcing Bearer auth on protected MCP operations while allowing discovery."""

    def __init__(
        self,
        app: ASGIApp,
        expected_token: str,
        max_body_bytes: int = DEFAULT_MAX_MCP_BODY_BYTES,
    ) -> None:
        self.app = app
        self.expected_token = expected_token
        self.max_body_bytes = max_body_bytes

    def _has_valid_bearer_token(self, scope: Scope) -> bool:
        if not self.expected_token:
            return False
        headers = {
            k.decode("latin-1").lower(): v.decode("latin-1")
            for k, v in scope.get("headers", [])
        }
        auth_header = headers.get("authorization", "")
        scheme, _, token = auth_header.partition(" ")
        return (
            scheme.lower() == "bearer"
            and bool(token)
            and secrets.compare_digest(token, self.expected_token)
        )

    async def _read_body(self, receive: Receive) -> bytes | None:
        chunks: list[bytes] = []
        total = 0
        while True:
            message = await receive()
            msg_type = message.get("type")
            if msg_type == "http.disconnect":
                break
            if msg_type != "http.request":
                continue
            chunk = message.get("body", b"")
            total += len(chunk)
            if total > self.max_body_bytes:
                return None
            if chunk:
                chunks.append(chunk)
            if not message.get("more_body", False):
                break
        return b"".join(chunks)

    @staticmethod
    def _extract_jsonrpc_methods(payload: Any) -> list[str] | None:
        if isinstance(payload, dict):
            items = [payload]
        elif isinstance(payload, list) and payload:
            items = payload
        else:
            return None

        methods: list[str] = []
        for item in items:
            if not isinstance(item, dict):
                return None
            method = item.get("method")
            if not isinstance(method, str) or not method:
                return None
            methods.append(method)
        return methods

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        http_method = scope.get("method", "").upper()

        # Streamable HTTP uses GET (SSE stream) and DELETE (session close) without JSON-RPC bodies
        if http_method in ("GET", "DELETE"):
            await self.app(scope, receive, send)
            return

        if http_method != "POST":
            await self.app(scope, receive, send)
            return

        body_bytes = await self._read_body(receive)
        if body_bytes is None:
            response = JSONResponse(
                status_code=413,
                content={"detail": "Request body too large."},
            )
            await response(scope, receive, send)
            return

        try:
            payload = json.loads(body_bytes.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            response = JSONResponse(
                status_code=400,
                content={"detail": "Malformed JSON-RPC request body."},
            )
            await response(scope, receive, send)
            return

        methods = self._extract_jsonrpc_methods(payload)
        if methods is None:
            response = JSONResponse(
                status_code=400,
                content={"detail": "Invalid JSON-RPC payload."},
            )
            await response(scope, receive, send)
            return

        is_public_discovery = all(m in PUBLIC_DISCOVERY_METHODS for m in methods)
        if not is_public_discovery and not self._has_valid_bearer_token(scope):
            response = JSONResponse(
                status_code=401,
                content={"detail": "Unauthorized: valid Bearer token required for MCP tool execution."},
                headers={"WWW-Authenticate": "Bearer"},
            )
            await response(scope, receive, send)
            return

        body_sent = False

        async def replay_receive() -> dict[str, Any]:
            nonlocal body_sent
            if not body_sent:
                body_sent = True
                return {"type": "http.request", "body": body_bytes, "more_body": False}
            return await receive()

        await self.app(scope, replay_receive, send)


def create_mcp_server(
    db_manager: DatabaseManager,
    settings: Settings,
) -> MCPServer:
    """Create and configure the LaunchDesk MCPServer with campaign tools."""

    mcp = MCPServer(
        name=settings.app_name,
        title="LaunchDesk Campaign Manager",
        description=(
            "MCP server for managing marketing campaigns in LaunchDesk. "
            "Claude generates campaign copy and uses these tools to persist, update, publish, and manage campaigns."
        ),
        version="0.1.0",
    )

    def _service() -> CampaignService:
        return CampaignService(SQLiteCampaignRepository(db_manager))

    def _public_url(slug: str) -> str:
        base = settings.base_url.rstrip("/")
        return f"{base}/c/{slug}"

    @mcp.tool(
        name="create_campaign",
        description=(
            "Create and save a new marketing campaign in LaunchDesk (starts in draft status). "
            "Use this when the user wants to create or save a new promotional campaign after you generate the copy."
        ),
    )
    def create_campaign(
        title: Annotated[str, Field(min_length=1, max_length=200, description="Campaign title")],
        business_name: Annotated[str, Field(min_length=1, max_length=150, description="Business name")],
        campaign_type: Annotated[str, Field(min_length=1, max_length=100, description="Campaign category, e.g. seasonal_promo")],
        description: Annotated[str, Field(min_length=1, max_length=5000, description="Full marketing campaign description")],
        offer_details: Annotated[str, Field(min_length=1, max_length=1000, description="Promotional offer details")],
        call_to_action: Annotated[str, Field(min_length=1, max_length=120, description="Call-to-action button text")],
        start_date: Annotated[str | None, Field(default=None, description="Optional start date (YYYY-MM-DD)")] = None,
        end_date: Annotated[str | None, Field(default=None, description="Optional end date (YYYY-MM-DD)")] = None,
        public_slug: Annotated[str | None, Field(default=None, max_length=120, description="Optional unique URL slug")] = None,
        cover_image: Annotated[str | None, Field(default=None, description=f"Optional cover image ID from library: {', '.join(sorted(VALID_COVER_IDS))}")] = None,
    ) -> dict[str, Any]:
        try:
            payload = CampaignCreate(
                title=title,
                business_name=business_name,
                campaign_type=campaign_type,
                description=description,
                offer_details=offer_details,
                call_to_action=call_to_action,
                start_date=start_date,
                end_date=end_date,
                public_slug=public_slug,
                cover_image=cover_image,
            )
            campaign = _service().create_campaign(payload)
            return {
                "message": "Campaign created successfully.",
                "campaign": campaign.to_dict(),
            }
        except (PydanticValidationError, LaunchDeskError) as exc:
            if isinstance(exc, DatabaseError):
                logger.exception("MCP database error in create_campaign: %s", exc)
                raise ValueError("An internal database error occurred.") from exc
            raise ValueError(str(exc)) from exc

    @mcp.tool(
        name="list_campaigns",
        description=(
            "List saved marketing campaigns with their IDs, titles, businesses, statuses, and slugs. "
            "Use this when the user asks to see their campaigns or when you need to look up a campaign_id."
        ),
    )
    def list_campaigns(
        status: Annotated[str | None, Field(default=None, description="Optional filter: draft, published, or archived")] = None,
        limit: Annotated[int, Field(default=50, ge=1, le=200, description="Maximum campaigns to return")] = 50,
        offset: Annotated[int, Field(default=0, ge=0, description="Pagination offset")] = 0,
    ) -> dict[str, Any]:
        try:
            status_enum = CampaignStatus(status.strip().lower()) if status else None
            items = _service().list_campaigns(status=status_enum, limit=limit, offset=offset)
            return {
                "count": len(items),
                "campaigns": [
                    {
                        "id": item.id,
                        "title": item.title,
                        "business_name": item.business_name,
                        "campaign_type": item.campaign_type,
                        "status": item.status.value,
                        "public_slug": item.public_slug,
                        "updated_at": item.updated_at,
                    }
                    for item in items
                ],
            }
        except (ValueError, LaunchDeskError) as exc:
            if isinstance(exc, DatabaseError):
                logger.exception("MCP database error in list_campaigns: %s", exc)
                raise ValueError("An internal database error occurred.") from exc
            raise ValueError(str(exc)) from exc

    @mcp.tool(
        name="get_campaign",
        description=(
            "Retrieve complete details for a single marketing campaign by ID, including full copy, dates, and public URL if published. "
            "Use this when the user wants to inspect or review a specific campaign."
        ),
    )
    def get_campaign(
        campaign_id: Annotated[str, Field(min_length=1, description="Unique campaign ID")],
    ) -> dict[str, Any]:
        try:
            campaign = _service().get_campaign(campaign_id)
            return {
                "campaign": campaign.to_dict(),
                "public_url": (
                    _public_url(campaign.public_slug)
                    if campaign.status == CampaignStatus.PUBLISHED
                    else None
                ),
            }
        except LaunchDeskError as exc:
            if isinstance(exc, DatabaseError):
                logger.exception("MCP database error in get_campaign: %s", exc)
                raise ValueError("An internal database error occurred.") from exc
            raise ValueError(str(exc)) from exc

    @mcp.tool(
        name="update_campaign",
        description=(
            "Update one or more editable fields on an existing marketing campaign. "
            "Use this when the user asks to edit, refine, or change a campaign's copy, offer, dates, slug, or status."
        ),
    )
    def update_campaign(
        campaign_id: Annotated[str, Field(min_length=1, description="Unique campaign ID")],
        title: Annotated[str | None, Field(default=None, min_length=1, max_length=200, description="Campaign title")] = None,
        business_name: Annotated[str | None, Field(default=None, min_length=1, max_length=150, description="Business name")] = None,
        campaign_type: Annotated[str | None, Field(default=None, min_length=1, max_length=100, description="Campaign category")] = None,
        description: Annotated[str | None, Field(default=None, min_length=1, max_length=5000, description="Campaign description")] = None,
        offer_details: Annotated[str | None, Field(default=None, min_length=1, max_length=1000, description="Promotional offer")] = None,
        call_to_action: Annotated[str | None, Field(default=None, min_length=1, max_length=120, description="CTA text")] = None,
        start_date: Annotated[str | None, Field(default=None, description="Start date (YYYY-MM-DD)")] = None,
        end_date: Annotated[str | None, Field(default=None, description="End date (YYYY-MM-DD)")] = None,
        public_slug: Annotated[str | None, Field(default=None, min_length=1, max_length=120, description="Unique public URL slug")] = None,
        cover_image: Annotated[str | None, Field(default=None, description=f"Optional cover image ID: {', '.join(sorted(VALID_COVER_IDS))}")] = None,
        status: Annotated[str | None, Field(default=None, description="Lifecycle status: draft, published, or archived")] = None,
    ) -> dict[str, Any]:
        updates: dict[str, Any] = {}
        for key, val in (
            ("title", title),
            ("business_name", business_name),
            ("campaign_type", campaign_type),
            ("description", description),
            ("offer_details", offer_details),
            ("call_to_action", call_to_action),
            ("start_date", start_date),
            ("end_date", end_date),
            ("public_slug", public_slug),
            ("cover_image", cover_image),
            ("status", status),
        ):
            if val is not None:
                updates[key] = val

        try:
            payload = CampaignUpdate(**updates)
            campaign = _service().update_campaign(campaign_id, payload)
            return {
                "message": "Campaign updated successfully.",
                "campaign": campaign.to_dict(),
            }
        except (PydanticValidationError, LaunchDeskError) as exc:
            if isinstance(exc, DatabaseError):
                logger.exception("MCP database error in update_campaign: %s", exc)
                raise ValueError("An internal database error occurred.") from exc
            raise ValueError(str(exc)) from exc

    @mcp.tool(
        name="publish_campaign",
        description=(
            "Publish a campaign so its public landing page goes live and return its public URL. "
            "Use this when the user asks to launch, publish, or share a campaign."
        ),
    )
    def publish_campaign(
        campaign_id: Annotated[str, Field(min_length=1, description="Unique campaign ID")],
    ) -> dict[str, Any]:
        try:
            campaign = _service().publish_campaign(campaign_id)
            return {
                "message": "Campaign published successfully.",
                "public_url": _public_url(campaign.public_slug),
                "campaign": campaign.to_dict(),
            }
        except LaunchDeskError as exc:
            if isinstance(exc, DatabaseError):
                logger.exception("MCP database error in publish_campaign: %s", exc)
                raise ValueError("An internal database error occurred.") from exc
            raise ValueError(str(exc)) from exc

    @mcp.tool(
        name="delete_campaign",
        description=(
            "Permanently delete a marketing campaign by ID. "
            "Use this only when the user explicitly requests removing a campaign."
        ),
    )
    def delete_campaign(
        campaign_id: Annotated[str, Field(min_length=1, description="Unique campaign ID")],
    ) -> dict[str, Any]:
        try:
            _service().delete_campaign(campaign_id)
            return {
                "deleted": True,
                "campaign_id": campaign_id,
                "message": "Campaign deleted successfully.",
            }
        except LaunchDeskError as exc:
            if isinstance(exc, DatabaseError):
                logger.exception("MCP database error in delete_campaign: %s", exc)
                raise ValueError("An internal database error occurred.") from exc
            raise ValueError(str(exc)) from exc

    return mcp


def create_protected_mcp_asgi_app(
    mcp_server: MCPServer,
    settings: Settings,
) -> ASGIApp:
    """Build the Streamable HTTP Starlette app wrapped with Bearer token authentication."""
    starlette_app = mcp_server.streamable_http_app(
        streamable_http_path="/",
        transport_security=TransportSecuritySettings(
            enable_dns_rebinding_protection=False,
        ),
    )
    return MCPBearerAuthMiddleware(starlette_app, settings.mcp_auth_token)
