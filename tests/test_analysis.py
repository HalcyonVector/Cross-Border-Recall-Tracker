import numpy as np
import pandas as pd
import pytest
from scipy import sparse

from recalls import lags, link
from recalls.predict import EDGES, as_of, expand


def test_old_canadian_links_resolve_through_the_notice_number():
    url = "http://healthycanadians.gc.ca/recall-alert-rappel-avis/hc-sc/2012/14984r-eng.php"
    assert link.notice_number(url) == "RA-14984"


def pairs(rows):
    return pd.DataFrame(rows, columns=["i", "j", "score"])


def test_one_weak_link_does_not_chain_two_products():
    # 0-1 and 2-3 are each certain. 1-2 scores well, but nothing else ties the two groups together.
    scored = pairs([(0, 1, 0.99), (2, 3, 0.99), (1, 2, 0.7)])
    group = link.cluster(np.array(["US", "CA", "US", "CA"]), scored, 0.6)
    assert group[0] == group[1] != group[2] == group[3]


def test_declared_links_always_join():
    group = link.cluster(np.array(["US", "CA"]), pairs([(0, 1, 0.01)]), 0.6, {(0, 1)})
    assert group[0] == group[1]


def test_unbranded_lookalikes_have_no_anchor():
    X = np.zeros((2, len(link.FEATURES)))
    X[:, link.FEATURES.index("name_ratio")] = 1
    X[1, link.FEATURES.index("same_gtin")] = 1
    assert link.anchored(X).tolist() == [False, True]


def test_dates_and_units_are_not_matching_features():
    assert not {"date", "day", "lag", "units"} & set(link.FEATURES)


def test_kaplan_meier_counts_open_cases_only_while_they_are_open():
    # One of four follows at day 10. One case was only watched for 5 days, so it was never at risk then.
    km = lags.kaplan_meier(np.array([5, 10, 50, 50]), np.array([False, True, False, False]), [7, 30])
    assert km[7] == 0 and km[30] == pytest.approx(1 / 3)


def test_lag_summary_has_a_side_for_each_regulator():
    s = lags.summary(pd.Series([-100, -3, 0, 7, 8, 200]))
    assert (s["a_first"], s["same_week"], s["b_first"]) == (2, 3, 1)


def test_going_back_in_time_hides_later_follow_ups():
    cases = pd.DataFrame({"day": [100, 100, 300], "time": [50, 150, 10], "event": [True, True, True]})
    past = as_of(cases, 200)
    assert past.event.tolist() == [True, False] and past.time.tolist() == [50, 100]


def test_open_cases_only_count_for_intervals_they_lived_through():
    X = np.zeros((2, 1))
    Z, y = expand(sparse.csr_matrix(X), np.array([20, 95]), np.array([True, False]))
    # The follow-up on day 20 is in intervals 1 and 2. The open case has finished intervals 1 to 3.
    assert Z.toarray()[:, 1:].sum(axis=0).tolist()[:4] == [2, 2, 1, 0] and y.sum() == 1 and EDGES[2] == 30


def test_prediction_log_detects_a_changed_entry(tmp_path):
    from recalls import log

    cases = pd.DataFrame({"row": [0, 1], "target": ["CA", "CA"], "day": [739000, 739001]})
    chances = pd.DataFrame({30: [0.1, 0.2], 90: [0.2, 0.3], 365: [0.3, 0.4]})
    ids = pd.Series(["US-1", "US-2"])
    assert log.append(cases, chances, ids, "2026-12-24", tmp_path) == 2
    assert log.append(cases, chances, ids, "2026-12-25", tmp_path) == 0
    entries = log.read(tmp_path)
    log.verify(entries)
    entries[0]["chance"]["30"] = 0.9
    with pytest.raises(ValueError):
        log.verify(entries)


def test_a_second_recall_that_brings_in_a_new_regulator_is_its_own_case():
    from recalls.link import split_rounds

    regulator = np.array(["US", "CA", "US", "UK"])
    group = np.zeros(4, dtype=int)
    assert split_rounds(group, regulator, np.array([0, 0, 700, 701])).tolist() == [0, 0, 2, 2]
    # A slow first notice from the UK, with no second US recall, is a slow follow-up and stays.
    assert split_rounds(group[:3], np.array(["US", "CA", "UK"]), np.array([0, 0, 700])).tolist() == [0, 0, 0]
