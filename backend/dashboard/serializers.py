import re
"""dashboard/serializers.py"""
from rest_framework import serializers

from accounts.models import User
from feed.models import Card
from payments.models import Subscription, Transaction
from predictions.models import ActiveDerby, League, Match, Team
from support.models import ContentReport, SupportMessage, SupportTicket
from herocarousel.models import CustomSlide, HeroImageConfig

from .models import AdminActionLog


class AdminLoginSerializer(serializers.Serializer):
    phone_number = serializers.CharField()
    password = serializers.CharField()


class AdminUserListSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id", "phone_number", "username", "avatar_url", "is_active", "is_staff",
            "is_subscriber", "is_subscription_active", "total_predictions",
            "correct_predictions", "accuracy_percentage", "date_joined",
        ]


class AdminUserDetailSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id", "phone_number", "username", "avatar_url", "date_of_birth", "is_active",
            "is_staff", "is_subscriber", "is_subscription_active",
            "subscription_expires_at", "current_streak", "best_streak",
            "total_predictions", "correct_predictions", "accuracy_percentage",
            "preferred_language", "date_joined",
        ]


class AdminMatchSerializer(serializers.ModelSerializer):
    home_team_name = serializers.CharField(source="home_team.name", read_only=True)
    away_team_name = serializers.CharField(source="away_team.name", read_only=True)
    league_name = serializers.CharField(source="league.name", read_only=True)

    class Meta:
        model = Match
        fields = [
            "id", "external_id", "league", "league_name", "home_team", "home_team_name",
            "away_team", "away_team_name", "kickoff_at", "matchday", "status",
            "home_score", "away_score", "is_big_match", "created_at",
        ]
        read_only_fields = ["id", "external_id", "created_at"]


class AdminLeagueSerializer(serializers.ModelSerializer):
    team_count = serializers.SerializerMethodField()

    class Meta:
        model = League
        fields = ["id", "code", "name", "poisson_key", "is_active", "team_count"]

    def get_team_count(self, obj):
        return obj.teams.count()


class AdminTeamSerializer(serializers.ModelSerializer):
    league_name = serializers.CharField(source="league.name", read_only=True)

    class Meta:
        model = Team
        fields = ["id", "name", "league", "league_name", "crest_url"]


class AdminTransactionSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)
    avatar_url = serializers.CharField(source="user.avatar_url", read_only=True)

    class Meta:
        model = Transaction
        fields = [
            "id", "user", "username", "avatar_url", "plan", "amount_tzs", "phone_number",
            "checkout_request_id", "status", "mpesa_receipt_number",
            "result_desc", "created_at",
        ]
        read_only_fields = fields


class AdminSubscriptionSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)

    class Meta:
        model = Subscription
        fields = ["id", "user", "username", "plan", "amount_tzs", "starts_at", "ends_at", "is_active"]


class AdminCardSerializer(serializers.ModelSerializer):
    class Meta:
        model = Card
        fields = ["id", "type", "match_id", "data", "is_active", "created_at"]


class AdminActionLogSerializer(serializers.ModelSerializer):
    admin_username = serializers.CharField(source="admin_user.username", read_only=True)

    class Meta:
        model = AdminActionLog
        fields = ["id", "admin_username", "action", "target_description", "details", "created_at"]
        read_only_fields = fields


class AdminActiveDerbySerializer(serializers.ModelSerializer):
    home_team_name = serializers.CharField(source="home_team.name", read_only=True)
    away_team_name = serializers.CharField(source="away_team.name", read_only=True)

    class Meta:
        model = ActiveDerby
        fields = [
            "id", "home_team", "home_team_name", "away_team", "away_team_name",
            "match", "derby_name", "starts_at", "ends_at", "theme_accent_color",
            "banner_text", "is_active", "created_at",
        ]


class AdminSupportMessageSerializer(serializers.ModelSerializer):
    sender_username = serializers.SerializerMethodField()

    class Meta:
        model = SupportMessage
        fields = ["id", "sender_type", "sender_username", "content", "created_at"]
        read_only_fields = fields

    def get_sender_username(self, obj):
        return obj.sender.username if obj.sender else None


class AdminSupportTicketListSerializer(serializers.ModelSerializer):
    user_username = serializers.SerializerMethodField()

    class Meta:
        model = SupportTicket
        fields = [
            "id", "user", "user_username", "guest_phone", "guest_name", "type",
            "subject", "status", "related_content_type", "related_object_id",
            "created_at", "updated_at",
        ]

    def get_user_username(self, obj):
        return obj.user.username if obj.user else None


class AdminSupportTicketDetailSerializer(serializers.ModelSerializer):
    user_username = serializers.SerializerMethodField()
    messages = AdminSupportMessageSerializer(many=True, read_only=True)

    class Meta:
        model = SupportTicket
        fields = [
            "id", "user", "user_username", "guest_phone", "guest_name", "type",
            "subject", "status", "related_content_type", "related_object_id",
            "created_at", "updated_at", "messages",
        ]

    def get_user_username(self, obj):
        return obj.user.username if obj.user else None


class AdminContentReportSerializer(serializers.ModelSerializer):
    reporter_username = serializers.CharField(source="reporter.username", read_only=True)

    class Meta:
        model = ContentReport
        fields = ["id", "reporter", "reporter_username", "content_type", "object_id", "reason", "note", "created_at"]


class AdminResetPasswordSerializer(serializers.Serializer):
    new_password = serializers.CharField(min_length=4)

    def validate_new_password(self, value):
        from django.contrib.auth.password_validation import validate_password
        from django.core.exceptions import ValidationError as DjangoValidationError

        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages))
        return value


class AdminCustomSlideSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomSlide
        fields = [
            "id", "title", "subtitle", "image_url", "cta_label", "route",
            "accent_color", "starts_at", "ends_at", "order", "is_active", "created_at",
        ]
        read_only_fields = ["id", "created_at"]


def cloudinary_public_id_from_url(url: str) -> str:
    """https://res.cloudinary.com/<cloud>/image/upload/[transforms/]v123/folder/id.png -> folder/id"""
    if not url or "/upload/" not in url:
        return ""
    tail = url.split("/upload/", 1)[1]
    parts = [p for p in tail.split("/") if p]
    for i, part in enumerate(parts):
        if part.startswith("v") and part[1:].isdigit():
            parts = parts[i + 1:]
            break
    else:
        # no version segment: drop leading transformation segments (f_auto,q_auto / w_800 …)
        while parts and ("," in parts[0] or re.match(r"^[a-z]{1,3}_[^/]+$", parts[0])):
            parts = parts[1:]
    public = "/".join(parts)
    return public.rsplit(".", 1)[0] if "." in public.rsplit("/", 1)[-1] else public


class AdminHeroImageConfigSerializer(serializers.ModelSerializer):
    slide_type_display = serializers.CharField(source="get_slide_type_display", read_only=True)

    class Meta:
        model = HeroImageConfig
        fields = [
            "id", "slide_type", "slide_type_display", "image_url",
            "cloudinary_public_id", "updated_at",
        ]
        read_only_fields = ["id", "slide_type", "updated_at"]

    def validate_image_url(self, value):
        value = (value or "").strip()
        if value and not value.startswith("https://res.cloudinary.com/"):
            raise serializers.ValidationError("Picha lazima iwe URL ya Cloudinary (https://res.cloudinary.com/...).")
        return value

    def validate(self, attrs):
        url = attrs.get("image_url")
        if url is not None and "cloudinary_public_id" not in attrs:
            attrs["cloudinary_public_id"] = cloudinary_public_id_from_url(url)
        return attrs
