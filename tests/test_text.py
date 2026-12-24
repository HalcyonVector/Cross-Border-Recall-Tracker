from recalls.text import asins, gtins, hazards, models, stated_hazards, units


def test_upc_and_ean_of_one_product_compare_equal():
    assert gtins("UPC 822843828494") == gtins("0822843828494") == ["00822843828494"]


def test_barcodes_need_a_correct_check_digit():
    assert gtins("822843828495") == []
    assert gtins("6-10696-55269-3") == ["00610696552693"]


def test_long_serial_numbers_are_not_barcodes():
    assert gtins("serial 12345678901234567") == []


def test_model_numbers_leave_out_sizes_and_standards():
    assert models("Model RGV3-305-N, 24V, 500ML, EN71, 2-in-1, 12-inch") == ["RGV3305N"]


def test_amazon_ids():
    assert asins("Amazon (ASIN: B0CDXK264G).") == ["B0CDXK264G"]


def test_units_per_country_as_us_notices_write_them():
    assert units("About 433 (In addition, about 70 were sold in Canada)")["CA"] == 70
    assert units("About 9,600 in the U.S. and 640 in Canada") == {"US": 9600, "CA": 640}
    assert units("About 1.5 million (in addition, about 45,000 were sold in Canada)")["CA"] == 45000


def test_units_as_canadian_notices_write_them():
    text = "The company reported 216 units of the affected products were sold in Canada and 2,136 were sold in the United States."
    assert units(text) == {"CA": 216, "US": 2136}


def test_a_year_or_a_missing_count_is_not_a_unit_count():
    assert units("Sold in Canada from 2019 to 2020") == {}


def test_hazards():
    assert hazards("The magnet can be swallowed") == ["Choking and swallowing"]
    assert "Electric shock" in hazards("the user could touch live parts")


def test_reports_of_injuries_are_not_a_hazard():
    none = "The heater can overheat, posing a fire hazard. As of May 8, 2017, the company has received no reports of injuries in Canada."
    assert stated_hazards(none) == ["Fire and burns"]
    assert (
        stated_hazards("The product is mislabelled. Health Canada has not received any reports of incidents or injuries.") == []
    )
    assert stated_hazards("The lights can catch fire, posing a risk of serious injury or death.") == ["Fire and burns"]


def test_stated_falls_and_crashes_are_kept():
    fall = "The weld can fail, posing a fall hazard. The company has received no reports of injuries."
    assert stated_hazards(fall) == ["Falls and injuries"]
    assert stated_hazards("The brakes can fail, posing a crash hazard.") == ["Falls and injuries"]
    assert stated_hazards("The blade guard can break, posing an injury hazard to the user.") == ["Falls and injuries"]


def test_incident_sentences_do_not_hide_other_hazards():
    wires = (
        "The design allows access to wires, potential for electric shock Neither company has received any reports of injuries."
    )
    assert stated_hazards(wires) == ["Electric shock"]
