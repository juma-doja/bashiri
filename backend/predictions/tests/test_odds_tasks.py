from unittest.mock import patch

from predictions.tasks import fetch_live_odds_task, fetch_upcoming_odds_task


@patch("django.core.cache.cache.set")
@patch("django.core.cache.cache.delete_pattern")
@patch("predictions.odds_service.update_all_live_odds", return_value=3)
def test_live_odds_task_uses_real_odds_service(update_odds, delete_cache, set_cache):
    result = fetch_live_odds_task.run()

    assert result == "fetch_live_odds_task: 3 entries updated"
    update_odds.assert_called_once_with()
    delete_cache.assert_called_once_with("odds_list_*")
    set_cache.assert_called_once()


@patch("django.core.cache.cache.set")
@patch("django.core.cache.cache.delete_pattern")
@patch(
    "predictions.odds_service.update_all_league_odds",
    return_value={"PL": 2, "PD": 1},
)
def test_upcoming_odds_task_uses_real_odds_service(
    update_odds, delete_cache, set_cache
):
    result = fetch_upcoming_odds_task.run()

    assert result == "fetch_upcoming_odds_task: 3 entries updated"
    update_odds.assert_called_once_with()
    delete_cache.assert_called_once_with("odds_list_*")
    set_cache.assert_called_once()
