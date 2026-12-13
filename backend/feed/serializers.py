"""feed/serializers.py"""
from collections import defaultdict

from django.db.models import Count
from rest_framework import serializers

from .models import Card, PollVote
from predictions.ai_pick_config import get_selection_label, normalize_probability_percent


class CardSerializer(serializers.ModelSerializer):
    def to_representation(self, instance):
        representation = super().to_representation(instance)
        # BIG_MATCH was an old alias; clients only implement AI_PICK.
        if representation["type"] == "BIG_MATCH":
            representation["type"] = "AI_PICK"
        data = representation.get("data") or {}
        if representation["type"] in {"POLL", "DEBATE"} and isinstance(data, dict):
            state = self.context.get("poll_state", {}).get(instance.pk)
            if state is not None:
                normalized_data = dict(data)
                normalized_data["tallies"] = state["tallies"]
                normalized_data["vote_count"] = sum(state["tallies"].values())
                normalized_data["user_vote"] = state["user_vote"]
                representation["data"] = data = normalized_data
        ai_pick = data.get("ai_pick") if isinstance(data, dict) else None
        if isinstance(ai_pick, dict):
            normalized_data = dict(data)
            normalized_pick = dict(ai_pick)
            selection = normalized_pick.get("selection") or normalized_pick.get("option_key")
            if selection:
                normalized_pick.setdefault("selection", selection)
                normalized_pick.setdefault("selection_label", get_selection_label(selection))
            if "probability_percent" in normalized_pick:
                normalized_pick["probability_percent"] = normalize_probability_percent(
                    normalized_pick["probability_percent"]
                )
            normalized_data["ai_pick"] = normalized_pick
            representation["data"] = normalized_data
        return representation

    class Meta:
        model = Card
        fields = ["id", "type", "match_id", "data", "created_at"]


def card_serializer_context(cards, user):
    """Attach canonical vote totals and the current user's vote in two queries."""
    poll_ids = [card.pk for card in cards if card.type in {"POLL", "DEBATE"}]
    if not poll_ids:
        return {"poll_state": {}}

    tallies = defaultdict(dict)
    for row in PollVote.objects.filter(card_id__in=poll_ids).values("card_id", "choice").annotate(total=Count("id")):
        tallies[row["card_id"]][row["choice"]] = row["total"]

    user_votes = {}
    if user and user.is_authenticated:
        user_votes = dict(PollVote.objects.filter(card_id__in=poll_ids, user=user).values_list("card_id", "choice"))

    return {
        "poll_state": {
            card_id: {"tallies": dict(tallies[card_id]), "user_vote": user_votes.get(card_id)}
            for card_id in poll_ids
        }
    }

class PollVoteSerializer(serializers.ModelSerializer):
    class Meta:
        model = PollVote
        fields = ["id", "card", "choice", "created_at"]
        read_only_fields = ["id", "created_at"]
