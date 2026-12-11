import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from dashboard.serializers import cloudinary_public_id_from_url
from herocarousel.models import HeroImageConfig
from herocarousel.services import build_hero_slides, get_hero_image

CLOUD_URL = "https://res.cloudinary.com/demo/image/upload/v1797007899/bashiri/hero-custom/abc123.png"


@pytest.mark.django_db
def test_hero_slides_endpoint_returns_json():
    response = APIClient().get("/api/hero/slides/")
    assert response.status_code == 200
    assert isinstance(response.json()["slides"], list)


@pytest.mark.django_db
def test_missing_or_empty_config_uses_frontend_default():
    assert get_hero_image("derby") == ""
    HeroImageConfig.objects.create(slide_type="derby", image_url="")
    assert get_hero_image("derby") == ""


@pytest.mark.django_db
def test_configured_image_is_served_in_slides():
    HeroImageConfig.objects.create(slide_type="pro", image_url=CLOUD_URL)
    assert get_hero_image("pro") == CLOUD_URL
    slides = build_hero_slides(None)
    assert any(s["image_url"] == CLOUD_URL for s in slides if s.get("type") == "PRO")


def test_public_id_parsing():
    assert cloudinary_public_id_from_url(CLOUD_URL) == "bashiri/hero-custom/abc123"
    assert cloudinary_public_id_from_url(
        "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/bashiri/hero/derby"
    ) == "bashiri/hero/derby"
    assert cloudinary_public_id_from_url("") == ""


@pytest.mark.django_db
def test_admin_patch_creates_missing_config_and_validates_url():
    admin = get_user_model().objects.create_superuser(username="heroadmin", phone_number="+255700000999", password="x-Strong-pass-1")
    client = APIClient()
    client.force_authenticate(admin)

    ok = client.patch("/api/dashboard/hero-images/mic/", {"image_url": CLOUD_URL}, format="json")
    assert ok.status_code == 200, ok.content
    assert ok.json()["cloudinary_public_id"] == "bashiri/hero-custom/abc123"
    assert HeroImageConfig.objects.get(slide_type="mic").image_url == CLOUD_URL

    bad = client.patch("/api/dashboard/hero-images/mic/", {"image_url": "https://evil.example/x.png"}, format="json")
    assert bad.status_code == 400

    unknown = client.patch("/api/dashboard/hero-images/not_a_type/", {"image_url": CLOUD_URL}, format="json")
    assert unknown.status_code == 404
