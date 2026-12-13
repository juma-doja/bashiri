from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("tips", "0008_usertip_is_active"),
    ]

    operations = [
        migrations.AddConstraint(
            model_name="usertip",
            constraint=models.UniqueConstraint(
                fields=("user", "match", "market_key", "selection"),
                name="unique_user_match_market_selection_tip",
            ),
        ),
    ]
