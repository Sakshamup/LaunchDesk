"""Curated local WebP campaign cover image library and category fallback resolver."""

from __future__ import annotations

from dataclasses import asdict, dataclass


@dataclass(frozen=True, slots=True)
class CoverAsset:
    """Metadata for a locally hosted campaign cover photograph."""

    id: str
    label: str
    category: str
    filename: str
    url: str
    alt: str

    def to_dict(self) -> dict[str, str]:
        return asdict(self)


COVER_LIBRARY: tuple[CoverAsset, ...] = (
    CoverAsset(
        id="coffee-cafe",
        label="Coffee & Cafes",
        category="Coffee shops and cafes",
        filename="coffee-cafe.webp",
        url="/static/images/coffee-cafe.webp",
        alt="Two porcelain cups of artisan espresso with latte art on a warm wooden cafe table",
    ),
    CoverAsset(
        id="restaurant-food",
        label="Restaurants & Food",
        category="Restaurants and food",
        filename="restaurant-food.webp",
        url="/static/images/restaurant-food.webp",
        alt="Freshly prepared cafe brunch sandwich served in warm sunlight on a wooden table",
    ),
    CoverAsset(
        id="fashion-boutique",
        label="Fashion & Boutiques",
        category="Fashion and boutiques",
        filename="fashion-boutique.webp",
        url="/static/images/fashion-boutique.webp",
        alt="Curated boutique storefront displaying tailored dresses and seasonal apparel",
    ),
    CoverAsset(
        id="beauty-salon",
        label="Beauty & Salons",
        category="Beauty and salons",
        filename="beauty-salon.webp",
        url="/static/images/beauty-salon.webp",
        alt="Warm cedar-paneled spa and beauty salon interior with tranquil water feature",
    ),
    CoverAsset(
        id="bakery-dessert",
        label="Bakery & Desserts",
        category="Bakery and desserts",
        filename="bakery-dessert.webp",
        url="/static/images/bakery-dessert.webp",
        alt="Golden flaky freshly baked croissant on a white porcelain plate",
    ),
    CoverAsset(
        id="fitness-wellness",
        label="Fitness & Wellness",
        category="Fitness and wellness",
        filename="fitness-wellness.webp",
        url="/static/images/fitness-wellness.webp",
        alt="Modern fitness and wellness studio overlooking a sunlit indoor lap pool",
    ),
    CoverAsset(
        id="retail-products",
        label="Retail Products",
        category="Retail products",
        filename="retail-products.webp",
        url="/static/images/retail-products.webp",
        alt="Artisan ceramic vessel being shaped by hand on a studio pottery wheel",
    ),
    CoverAsset(
        id="events-seasonal",
        label="Events & Seasonal",
        category="Events and seasonal promotions",
        filename="events-seasonal.webp",
        url="/static/images/events-seasonal.webp",
        alt="Hand-painted seasonal glass lanterns glowing at an artisan market",
    ),
)

_COVER_MAP: dict[str, CoverAsset] = {item.id: item for item in COVER_LIBRARY}
VALID_COVER_IDS: frozenset[str] = frozenset(_COVER_MAP.keys())


def get_cover_by_id(cover_id: str) -> CoverAsset | None:
    """Return a CoverAsset by its ID, or None if not found."""
    return _COVER_MAP.get(cover_id)


def resolve_cover_asset(
    cover_image: str | None,
    campaign_type: str | None = None,
) -> CoverAsset:
    """Return the selected cover asset or a category-appropriate fallback."""
    if cover_image and cover_image in _COVER_MAP:
        return _COVER_MAP[cover_image]

    cat = (campaign_type or "").lower()
    if any(k in cat for k in ("coffee", "cafe", "espresso", "latte", "tea")):
        return _COVER_MAP["coffee-cafe"]
    if any(k in cat for k in ("bakery", "pastry", "dessert", "cake", "bread", "gelato")):
        return _COVER_MAP["bakery-dessert"]
    if any(k in cat for k in ("food", "restaurant", "dining", "brunch", "bistro", "kitchen")):
        return _COVER_MAP["restaurant-food"]
    if any(k in cat for k in ("fashion", "boutique", "apparel", "clothing", "wear")):
        return _COVER_MAP["fashion-boutique"]
    if any(k in cat for k in ("beauty", "salon", "spa", "skin", "hair", "cosmetic")):
        return _COVER_MAP["beauty-salon"]
    if any(k in cat for k in ("fitness", "wellness", "yoga", "gym", "pilates", "health")):
        return _COVER_MAP["fitness-wellness"]
    if any(k in cat for k in ("retail", "product", "shop", "store", "craft", "ceramic")):
        return _COVER_MAP["retail-products"]
    return _COVER_MAP["events-seasonal"]
