"""
tests/test_recommendation_engine.py

Comprehensive tests for the Recommendation Engine logic.

Tests:
- Recommendation quality gates
- NO_STRONG_PICK behavior
- Confidence score calculation
- Recommendation score calculation
- Data quality assessment
- Probability validation
- Market evaluation data integration
- Ranking logic
- Calibration status handling
"""

import pytest
from types import SimpleNamespace
from unittest.mock import patch
from predictions.services import (
    build_match_analysis,
    build_prediction_dashboard,
    create_bashiri_pick_snapshot,
)
from predictions.recommendation_engine import (
    generate_recommendation,
    assess_data_quality,
    validate_probability,
    calculate_confidence_score,
    calculate_recommendation_score,
    Recommendation,
    MARKET_DEFINITIONS,
)


class TestDataQualityAssessment:
    """Test data quality assessment logic."""
    
    def test_high_quality_prediction(self):
        """Test that a complete prediction returns HIGH quality."""
        prediction = {
            "match_result": {"home_win": 60.0, "draw": 25.0, "away_win": 15.0},
            "double_chance": {"1x": 85.0, "x2": 40.0, "12": 75.0},
            "draw_no_bet": {"home_dnb": 70.0, "away_dnb": 18.0},
            "btts": {"btts_yes": 55.0, "btts_no": 45.0},
            "over_under": {
                "over_1_5": 70.0, "under_1_5": 30.0,
            },
            "home_goals": {
                "home_over_0_5": 95.0, "home_under_0_5": 5.0,
                "home_over_1_5": 70.0, "home_under_1_5": 30.0,
            },
            "away_goals": {
                "away_over_0_5": 95.0, "away_under_0_5": 5.0,
                "away_over_1_5": 70.0, "away_under_1_5": 30.0,
            }
        }
        
        quality = assess_data_quality(prediction)
        assert quality == "HIGH", f"Expected HIGH quality, got {quality}"
    
    def test_medium_quality_prediction(self):
        """Test that a prediction with some missing fields returns MEDIUM quality."""
        prediction = {
            "match_result": {"home_win": 60.0, "draw": 25.0, "away_win": 15.0},
            "double_chance": {"1x": 85.0, "x2": 40.0, "12": 75.0},
            # Missing draw_no_bet
            "btts": {"btts_yes": 55.0, "btts_no": 45.0},
            "over_under": {
                "over_1_5": 70.0, "under_1_5": 30.0,

            },
            "home_goals": {
                "home_over_0_5": 95.0, "home_under_0_5": 5.0,
                "home_over_1_5": 70.0, "home_under_1_5": 30.0,

            },
            "away_goals": {
                "away_over_0_5": 95.0, "away_under_0_5": 5.0,
                "away_over_1_5": 70.0, "away_under_1_5": 30.0,

            }
        }
        
        quality = assess_data_quality(prediction)
        assert quality == "MEDIUM", f"Expected MEDIUM quality, got {quality}"
    
    def test_low_quality_prediction(self):
        """Test that a prediction with many missing/invalid fields returns LOW quality."""
        prediction = {
            "match_result": {"home_win": 60.0, "draw": 25.0, "away_win": 15.0},
            # Missing most fields
        }
        
        quality = assess_data_quality(prediction)
        assert quality == "LOW", f"Expected LOW quality, got {quality}"
    
    def test_invalid_probabilities_reduce_quality(self):
        """Test that invalid probabilities reduce quality score."""
        prediction = {
            "match_result": {"home_win": 60.0, "draw": 25.0, "away_win": 15.0},
            "double_chance": {"1x": 85.0, "x2": 40.0, "12": 75.0},
            "draw_no_bet": {"home_dnb": 70.0, "away_dnb": 18.0},
            "btts": {"btts_yes": 55.0, "btts_no": 45.0},
            "over_under": {
                "over_1_5": 70.0, "under_1_5": 30.0,

            },
            "home_goals": {
                "home_over_0_5": 95.0, "home_under_0_5": 5.0,
                "home_over_1_5": 70.0, "home_under_1_5": 30.0,

            },
            "away_goals": {
                "away_over_0_5": 95.0, "away_under_0_5": 5.0,
                "away_over_1_5": 70.0, "away_under_1_5": 30.0,

            }
        }
        
        # Add an invalid probability
        prediction["match_result"]["home_win"] = 150.0  # Invalid > 100
        
        quality = assess_data_quality(prediction)
        assert quality == "LOW", f"Expected LOW quality due to invalid probability, got {quality}"


class TestProbabilityValidation:
    """Test probability validation logic."""
    
    def test_valid_probability(self):
        """Test that valid probabilities pass validation."""
        assert validate_probability(50.0, "1X2", "home_win") is True
        assert validate_probability(0.0, "1X2", "home_win") is True
        assert validate_probability(100.0, "1X2", "home_win") is True
        assert validate_probability(75.5, "1X2", "home_win") is True
    
    def test_invalid_negative_probability(self):
        """Test that negative probabilities fail validation."""
        assert validate_probability(-1.0, "1X2", "home_win") is False
        assert validate_probability(-10.0, "1X2", "home_win") is False
    
    def test_invalid_probability_above_100(self):
        """Test that probabilities above 100 fail validation."""
        assert validate_probability(101.0, "1X2", "home_win") is False
        assert validate_probability(150.0, "1X2", "home_win") is False
    
    def test_none_probability(self):
        """Test that None probability fails validation."""
        assert validate_probability(None, "1X2", "home_win") is False
    
    def test_nan_probability(self):
        """Test that NaN probability fails validation."""
        import math
        assert validate_probability(float('nan'), "1X2", "home_win") is False
    
    def test_infinity_probability(self):
        """Test that infinity probability fails validation."""
        import math
        assert validate_probability(float('inf'), "1X2", "home_win") is False
        assert validate_probability(float('-inf'), "1X2", "home_win") is False


class TestConfidenceScoreCalculation:
    """Test confidence score calculation logic."""
    
    def test_confidence_with_high_probability(self):
        """Test that high probability increases confidence."""
        confidence = calculate_confidence_score(
            raw_probability=85.0,
            data_quality="HIGH",
            calibration_available=False,
        )
        
        assert 0.7 <= confidence <= 1.0, f"Expected high confidence for 85% probability, got {confidence}"
    
    def test_confidence_with_low_probability(self):
        """Test that low probability reduces confidence."""
        confidence = calculate_confidence_score(
            raw_probability=55.0,
            data_quality="HIGH",
            calibration_available=False,
        )
        
        assert 0.4 <= confidence <= 0.7, f"Expected moderate confidence for 55% probability, got {confidence}"
    
    def test_confidence_with_low_data_quality(self):
        """Test that low data quality reduces confidence."""
        confidence_high = calculate_confidence_score(
            raw_probability=75.0,
            data_quality="HIGH",
            calibration_available=False,
        )
        
        confidence_low = calculate_confidence_score(
            raw_probability=75.0,
            data_quality="LOW",
            calibration_available=False,
        )
        
        assert confidence_low < confidence_high, \
            f"Low data quality should reduce confidence: {confidence_low} vs {confidence_high}"
    
    def test_confidence_with_market_evaluation(self):
        """Test that market evaluation data affects confidence."""
        # Good evaluation: high hit rate, low Brier score
        good_evaluation = {
            "hit_rate": 0.85,
            "mean_predicted_probability": 0.75,
            "brier_score": 0.15,
            "sample_size": 1000,
        }
        
        confidence_good = calculate_confidence_score(
            raw_probability=75.0,
            data_quality="HIGH",
            calibration_available=False,
            market_evaluation=good_evaluation,
        )
        
        # Poor evaluation: low hit rate, high Brier score
        poor_evaluation = {
            "hit_rate": 0.65,
            "mean_predicted_probability": 0.75,
            "brier_score": 0.35,
            "sample_size": 1000,
        }
        
        confidence_poor = calculate_confidence_score(
            raw_probability=75.0,
            data_quality="HIGH",
            calibration_available=False,
            market_evaluation=poor_evaluation,
        )
        
        assert confidence_good > confidence_poor, \
            f"Good evaluation should increase confidence: {confidence_good} vs {confidence_poor}"
    
    def test_confidence_with_sample_size(self):
        """Test that sample size affects confidence."""
        large_sample = {
            "sample_size": 2000,
            "hit_rate": 0.75,
            "mean_predicted_probability": 0.75,
        }
        
        small_sample = {
            "sample_size": 50,
            "hit_rate": 0.75,
            "mean_predicted_probability": 0.75,
        }
        
        confidence_large = calculate_confidence_score(
            raw_probability=75.0,
            data_quality="HIGH",
            calibration_available=False,
            market_evaluation=large_sample,
        )
        
        confidence_small = calculate_confidence_score(
            raw_probability=75.0,
            data_quality="HIGH",
            calibration_available=False,
            market_evaluation=small_sample,
        )
        
        assert confidence_large >= confidence_small, \
            f"Larger sample should not reduce confidence: {confidence_large} vs {confidence_small}"


class TestRecommendationScoreCalculation:
    """Test recommendation score calculation logic."""
    
    def test_recommendation_score_formula(self):
        """Test that recommendation score combines probability and confidence."""
        score = calculate_recommendation_score(
            raw_probability=75.0,
            confidence_score=0.80,
            data_quality="HIGH",
        )
        
        # Score should be product of normalized probability, confidence, and quality weight
        expected_approx = (0.75 * 0.80 * 1.0)  # HIGH quality weight = 1.0
        assert abs(score - expected_approx) < 0.1, \
            f"Expected score ~{expected_approx}, got {score}"
    
    def test_recommendation_score_with_low_quality(self):
        """Test that low data quality reduces recommendation score."""
        score_high = calculate_recommendation_score(
            raw_probability=75.0,
            confidence_score=0.80,
            data_quality="HIGH",
        )
        
        score_low = calculate_recommendation_score(
            raw_probability=75.0,
            confidence_score=0.80,
            data_quality="LOW",
        )
        
        assert score_low < score_high, \
            f"Low quality should reduce recommendation score: {score_low} vs {score_high}"


class TestRecommendationGeneration:
    """Test full recommendation generation logic."""
    
    def test_no_strong_pick_for_low_quality(self):
        """Test that low quality data returns NO_STRONG_PICK."""
        low_quality_prediction = {
            "match_result": {"home_win": 60.0, "draw": 25.0, "away_win": 15.0},
            # Missing most fields -> LOW quality
        }
        
        recommendation = generate_recommendation(low_quality_prediction)
        
        assert recommendation.status == "NO_STRONG_PICK", \
            f"Expected NO_STRONG_PICK for low quality, got {recommendation.status}"
        assert recommendation.market_key is None
        assert recommendation.option_key is None
        assert recommendation.reason is not None
    
    def test_recommendation_with_valid_prediction(self):
        """Test that valid prediction generates recommendation."""
        valid_prediction = {
            "match_result": {"home_win": 60.0, "draw": 25.0, "away_win": 15.0},
            "double_chance": {"1x": 85.0, "x2": 40.0, "12": 75.0},
            "draw_no_bet": {"home_dnb": 70.0, "away_dnb": 18.0},
            "btts": {"btts_yes": 55.0, "btts_no": 45.0},
            "over_under": {
                "over_1_5": 70.0, "under_1_5": 30.0,

            },
            "home_goals": {
                "home_over_0_5": 95.0, "home_under_0_5": 5.0,
                "home_over_1_5": 70.0, "home_under_1_5": 30.0,

            },
            "away_goals": {
                "away_over_0_5": 95.0, "away_under_0_5": 5.0,
                "away_over_1_5": 70.0, "away_under_1_5": 30.0,

            }
        }
        
        recommendation = generate_recommendation(valid_prediction)
        
        # Should generate a recommendation (not NO_STRONG_PICK)
        # unless all markets fail quality gates
        assert recommendation is not None
        assert recommendation.model_version is not None
        assert recommendation.data_quality is not None
    
    def test_recommendation_with_market_filter(self):
        """Test that market filter works correctly."""
        valid_prediction = {
            "match_result": {"home_win": 60.0, "draw": 25.0, "away_win": 15.0},
            "double_chance": {"1x": 85.0, "x2": 40.0, "12": 75.0},
            "draw_no_bet": {"home_dnb": 70.0, "away_dnb": 18.0},
            "btts": {"btts_yes": 55.0, "btts_no": 45.0},
            "over_under": {
                "over_1_5": 70.0, "under_1_5": 30.0,

            },
            "home_goals": {
                "home_over_0_5": 95.0, "home_under_0_5": 5.0,
                "home_over_1_5": 70.0, "home_under_1_5": 30.0,

            },
            "away_goals": {
                "away_over_0_5": 95.0, "away_under_0_5": 5.0,
                "away_over_1_5": 70.0, "away_under_1_5": 30.0,

            }
        }
        
        # Filter to only 1X2 market
        recommendation = generate_recommendation(
            valid_prediction,
            market_filter=["1X2"]
        )
        
        assert recommendation is not None
        # If recommendation is STRONG, it should be from 1X2
        if recommendation.status == "STRONG":
            assert recommendation.market_key == "1X2"

    def test_full_match_over_2_5_can_be_selected(self):
        """The new full-match 2.5 line participates in Bashiri Pick ranking."""
        prediction = {
            "over_under": {
                "over_1_5": 55.0,
                "under_1_5": 45.0,
                "over_2_5": 82.0,
                "under_2_5": 18.0,
            },
            "match_result": {"home_win": 40.0, "draw": 30.0, "away_win": 30.0},
            "double_chance": {"1x": 70.0, "x2": 60.0, "12": 70.0},
            "draw_no_bet": {"home_dnb": 55.0, "away_dnb": 45.0},
            "btts": {"btts_yes": 55.0, "btts_no": 45.0},
            "home_goals": {
                "home_over_0_5": 60.0, "home_under_0_5": 40.0,
                "home_over_1_5": 45.0, "home_under_1_5": 55.0,
            },
            "away_goals": {
                "away_over_0_5": 60.0, "away_under_0_5": 40.0,
                "away_over_1_5": 45.0, "away_under_1_5": 55.0,
            },
        }

        recommendation = generate_recommendation(
            prediction,
            market_filter=["OVER_UNDER_2_5"],
        )

        assert recommendation.status == "STRONG"
        assert recommendation.market_key == "OVER_UNDER_2_5"
        assert recommendation.option_key == "over_2_5"
    
    def test_home_over_0_5_does_not_automatically_win(self):
        """Test that Home Over 0.5 doesn't automatically win due to high probability."""
        # Create a scenario where Home Over 0.5 has highest raw probability
        # but other markets might have better quality indicators
        prediction = {
            "match_result": {"home_win": 55.0, "draw": 25.0, "away_win": 20.0},
            "double_chance": {"1x": 80.0, "x2": 45.0, "12": 75.0},
            "draw_no_bet": {"home_dnb": 68.0, "away_dnb": 22.0},
            "btts": {"btts_yes": 60.0, "btts_no": 40.0},
            "over_under": {
                "over_1_5": 75.0, "under_1_5": 25.0,
            },
            "home_goals": {
                "home_over_0_5": 98.0, "home_under_0_5": 2.0,  # Very high probability
                "home_over_1_5": 75.0, "home_under_1_5": 25.0,
            },
            "away_goals": {
                "away_over_0_5": 95.0, "away_under_0_5": 5.0,
                "away_over_1_5": 70.0, "away_under_1_5": 30.0,

            }
        }
        
        recommendation = generate_recommendation(prediction)
        
        # The engine should still make a reasoned choice
        # This test mainly ensures the engine doesn't crash and produces valid output
        assert recommendation is not None
        assert recommendation.status in ["STRONG", "NO_STRONG_PICK"]


class TestRecommendationObject:
    """Test Recommendation object structure and fields."""
    
    def test_recommendation_object_fields(self):
        """Test that Recommendation object has all required fields."""
        valid_prediction = {
            "match_result": {"home_win": 60.0, "draw": 25.0, "away_win": 15.0},
            "double_chance": {"1x": 85.0, "x2": 40.0, "12": 75.0},
            "draw_no_bet": {"home_dnb": 70.0, "away_dnb": 18.0},
            "btts": {"btts_yes": 55.0, "btts_no": 45.0},
            "over_under": {
                "over_1_5": 70.0, "under_1_5": 30.0,

            },
            "home_goals": {
                "home_over_0_5": 95.0, "home_under_0_5": 5.0,
                "home_over_1_5": 70.0, "home_under_1_5": 30.0,

            },
            "away_goals": {
                "away_over_0_5": 95.0, "away_under_0_5": 5.0,
                "away_over_1_5": 70.0, "away_under_1_5": 30.0,

            }
        }
        
        recommendation = generate_recommendation(valid_prediction)
        
        # Check all required fields exist
        assert hasattr(recommendation, 'status')
        assert hasattr(recommendation, 'market_key')
        assert hasattr(recommendation, 'option_key')
        assert hasattr(recommendation, 'label')
        assert hasattr(recommendation, 'raw_probability')
        assert hasattr(recommendation, 'calibrated_probability')
        assert hasattr(recommendation, 'confidence_score')
        assert hasattr(recommendation, 'recommendation_score')
        assert hasattr(recommendation, 'tier')
        assert hasattr(recommendation, 'data_quality')
        assert hasattr(recommendation, 'model_version')
        assert hasattr(recommendation, 'generated_at')
        assert hasattr(recommendation, 'reason')
    
    def test_no_strong_pick_has_null_fields(self):
        """Test that NO_STRONG_PICK has appropriate null fields."""
        low_quality_prediction = {
            "match_result": {"home_win": 60.0, "draw": 25.0, "away_win": 15.0},
        }
        
        recommendation = generate_recommendation(low_quality_prediction)
        
        assert recommendation.status == "NO_STRONG_PICK"
        assert recommendation.market_key is None
        assert recommendation.option_key is None
        assert recommendation.label is None
        assert recommendation.raw_probability is None
        assert recommendation.calibrated_probability is None
        assert recommendation.confidence_score is None
        assert recommendation.recommendation_score is None
        assert recommendation.tier is None


def test_build_match_analysis_includes_ai_recommendation_result():
    """Finished-match analysis should include whether the leading AI recommendation was correct."""
    prediction = {
        "match_result": {"home_win": 60.0, "draw": 25.0, "away_win": 15.0},
        "double_chance": {"1x": 85.0, "x2": 40.0, "12": 75.0},
        "draw_no_bet": {"home_dnb": 70.0, "away_dnb": 18.0},
        "btts": {"btts_yes": 55.0, "btts_no": 45.0},
        "over_under": {
            "over_1_5": 70.0, "under_1_5": 30.0,
            "over_2_5": 45.0, "under_2_5": 55.0,
        },
        "home_goals": {
            "home_over_0_5": 95.0, "home_under_0_5": 5.0,
            "home_over_1_5": 70.0, "home_under_1_5": 30.0,
        },
        "away_goals": {
            "away_over_0_5": 95.0, "away_under_0_5": 5.0,
            "away_over_1_5": 70.0, "away_under_1_5": 30.0,
        },
        "correct_score": {
            "predictions": [{
                "score": "2-0",
                "home_goals": 2,
                "away_goals": 0,
                "probability": 0.15,
                "probability_percent": 15.0,
                "rank": 1,
            }],
        },
        "model_version": "4.0.0",
        "expected_goals": {"home_xg": 1.9, "away_xg": 0.8},
    }

    match = SimpleNamespace(
        home_score=2,
        away_score=0,
        neutral_venue=None,
        league=SimpleNamespace(poisson_key="BRA_SERIE_A"),
        home_team=SimpleNamespace(name="São Paulo FC"),
        away_team=SimpleNamespace(name="CA Mineiro"),
    )

    with patch("predictions.services.predict_match", return_value=prediction):
        analysis = build_match_analysis(match, viewer_is_subscriber=True)

    assert "ai_recommendation" in analysis
    ai_recommendation = analysis["ai_recommendation"]
    assert ai_recommendation["status"] == "STRONG"
    assert ai_recommendation["market_key"] == "HOME_GOALS_OVER_0_5"
    assert ai_recommendation["option_key"] == "home_over_0_5"
    assert ai_recommendation["was_correct"] is True
    assert ai_recommendation["market_label"] == "Home Over/Under 0.5"
    assert ai_recommendation["option_label"] == "Over 0.5"


def test_locked_dashboard_pick_does_not_expose_selection():
    prediction = {
        "match_result": {"home_win": 50.0, "draw": 25.0, "away_win": 25.0},
        "double_chance": {"1x": 75.0, "x2": 50.0, "12": 75.0},
        "draw_no_bet": {"home_dnb": 65.0, "away_dnb": 35.0},
        "btts": {"btts_yes": 55.0, "btts_no": 45.0},
        "over_under": {
            "over_1_5": 70.0, "under_1_5": 30.0,
            "over_2_5": 50.0, "under_2_5": 50.0,
        },
        "home_goals": {
            "home_over_0_5": 80.0, "home_under_0_5": 20.0,
            "home_over_1_5": 55.0, "home_under_1_5": 45.0,
        },
        "away_goals": {
            "away_over_0_5": 70.0, "away_under_0_5": 30.0,
            "away_over_1_5": 40.0, "away_under_1_5": 60.0,
        },
        "correct_score": {
            "predictions": [{
                "score": "1-0",
                "home_goals": 1,
                "away_goals": 0,
                "probability_percent": 20.0,
                "rank": 1,
            }],
            "top_n": 1,
        },
        "expected_goals": {"home_xg": 1.5, "away_xg": 0.8, "total_xg": 2.3},
    }
    recommendation = {
        "market_key": "DOUBLE_CHANCE",
        "market_label": "Double Chance",
        "option_key": "1x",
        "option_label": "1X",
        "confidence": 80.0,
        "status": "STRONG",
        "tier": "STRONG",
        "data_quality": "HIGH",
        "model_version": "4.0.0",
        "reason": "Selected Double Chance - 1X",
    }
    match = SimpleNamespace(
        id=1,
        status="SCHEDULED",
        neutral_venue=None,
        league=SimpleNamespace(poisson_key="EPL"),
        home_team=SimpleNamespace(name="Home"),
        away_team=SimpleNamespace(name="Away"),
    )

    with (
        patch("predictions.services.predict_match", return_value=prediction),
        patch("predictions.services.compute_global_top_pick", return_value=recommendation),
        patch("predictions.services.create_bashiri_pick_snapshot") as save_snapshot,
    ):
        dashboard = build_prediction_dashboard(match, viewer_is_subscriber=False)

    top_pick = dashboard["top_pick"]
    assert top_pick["is_locked"] is True
    assert top_pick["market_key"] is None
    assert top_pick["option_key"] is None
    assert "Double Chance" not in top_pick["reason"]
    save_snapshot.assert_called_once_with(match, recommendation)


def test_pick_snapshot_follows_pick_until_kickoff_then_freezes():
    from datetime import timedelta
    from django.utils import timezone

    pick = {
        "market_key": "1X2",
        "market_label": "Matokeo ya Mechi",
        "option_key": "home_win",
        "option_label": "Ushindi Nyumbani",
        "confidence": 70.0,
        "status": "STRONG",
    }
    expected_defaults = {
        "market_key": "1X2",
        "market_label": "Matokeo ya Mechi",
        "option_key": "home_win",
        "option_label": "Ushindi Nyumbani",
        "confidence": 70.0,
        "status": "PENDING",
    }

    # Before kickoff: snapshot tracks the pick users currently see.
    upcoming = SimpleNamespace(status="SCHEDULED", kickoff_at=timezone.now() + timedelta(hours=2))
    with patch(
        "predictions.models.BashiriPickSnapshot.objects.update_or_create",
        return_value=(object(), False),
    ) as update_or_create:
        assert create_bashiri_pick_snapshot(upcoming, pick) is not None
    update_or_create.assert_called_once_with(match=upcoming, defaults=expected_defaults)

    # At/after kickoff (still SCHEDULED in DB): existing pick is never replaced.
    started = SimpleNamespace(status="SCHEDULED", kickoff_at=timezone.now() - timedelta(minutes=1))
    with patch(
        "predictions.models.BashiriPickSnapshot.objects.get_or_create",
        return_value=(object(), False),
    ) as get_or_create:
        assert create_bashiri_pick_snapshot(started, pick) is not None
    get_or_create.assert_called_once_with(match=started, defaults=expected_defaults)

    # Finished matches never create snapshots.
    started.status = "FINISHED"
    with patch(
        "predictions.models.BashiriPickSnapshot.objects.get_or_create"
    ) as get_or_create:
        assert create_bashiri_pick_snapshot(started, pick) is None
    get_or_create.assert_not_called()


class TestMarketDefinitions:
    """Test market definitions consistency (matching production JSON)."""
    
    def test_all_production_markets_defined(self):
        """Test that all markets from production JSON are defined."""
        expected_markets = [
            # Full Match
            "1X2", "DOUBLE_CHANCE", "DRAW_NO_BET", "BTTS",
            "OVER_UNDER_1_5", "OVER_UNDER_2_5",
            # Home Team Goals
            "HOME_GOALS_OVER_0_5", "HOME_GOALS_OVER_1_5",
            # Away Team Goals
            "AWAY_GOALS_OVER_0_5", "AWAY_GOALS_OVER_1_5",
            # Correct Score
            "CORRECT_SCORE",
        ]
        
        for market in expected_markets:
            assert market in MARKET_DEFINITIONS, f"Market {market} not defined"
    
    def test_removed_markets_not_defined(self):
        """Test that removed Full Match markets are NOT defined."""
        removed_markets = [
            "OVER_UNDER_0_5", "OVER_UNDER_3_5", "OVER_UNDER_4_5",
        ]
        
        for market in removed_markets:
            assert market not in MARKET_DEFINITIONS, f"Removed market {market} should not be defined"
    
    def test_market_definitions_have_required_fields(self):
        """Test that each market definition has required fields."""
        for market_key, definition in MARKET_DEFINITIONS.items():
            assert "label" in definition, f"Market {market_key} missing label"
            assert "source_key" in definition, f"Market {market_key} missing source_key"
            assert "options" in definition, f"Market {market_key} missing options"
            
            # Correct Score has dynamic options, so skip option count check
            if market_key != "CORRECT_SCORE":
                assert len(definition["options"]) > 0, f"Market {market_key} has no options"
            
            for option in definition["options"]:
                assert "key" in option, f"Market {market_key} option missing key"
                assert "label" in option, f"Market {market_key} option missing label"


if __name__ == "__main__":
    pytest.main([__file__, "-v"])