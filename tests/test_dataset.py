from types import SimpleNamespace

from dataset.build import clean, country, hazards
from dataset.docs import SUBTITLE, TITLE


def test_contact_details_are_removed_and_model_numbers_kept():
    assert clean("Write to help@shop.example.com or call 844-365-6197") == "Write to [email removed] or call [phone removed]"
    assert clean("Toll free 1-800-328-7363 or (302) 448-4207") == "Toll free [phone removed] or [phone removed]"
    assert clean("Models 864-100-1002 and 18V@3.5A") == "Models 864-100-1002 and 18V@3.5A"


def test_markup_is_removed():
    assert clean('Bag <font color="#ff0000">(RED)</font> &amp; strap') == "Bag (RED) & strap"
    assert clean('Listed <a href="http://ec.europa.eu/cut') == "Listed"


def test_country_spellings():
    assert country("People's Republic of China") == country("China") == "China"
    assert country("Türkiye") == "Turkey"
    assert country("Unknown") is None
    assert country("China and Italy") == "China and Italy"


def test_injury_boilerplate_is_not_a_hazard():
    found = ["Fire and burns", "Falls and injuries"]
    heater = SimpleNamespace(regulator="CA", title="Heater recalled due to fire hazard", hazards=found)
    ladder = SimpleNamespace(regulator="US", title="Ladders Recalled Due to Fall Hazard", hazards=found[1:])
    assert hazards(heater) == "Fire and burns"
    assert hazards(ladder) == "Falls and injuries"


def test_kaggle_length_limits():
    assert 6 <= len(TITLE) <= 50 and 20 <= len(SUBTITLE) <= 80
