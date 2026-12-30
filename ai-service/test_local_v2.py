import numpy as np
from unittest.mock import Mock
import local_v2

photo = np.zeros((1,224,224,3))
config = dict(species=["Jade","Tomato"], health=["Jade|symptom","Tomato|late blight"],
              version="test", species_gate=[.75,.2], health_gate=[.8,.25],
              allow={"Jade":[],"Tomato":["Tomato|late blight"]})


def test_no_cross_species():
    legacy=Mock(return_value=dict(species="Tomato",condition="late blight",confidence=.997))
    net=Mock(return_value=([[.99,.01]],[[.003,.997]]))
    result=local_v2.assess((net,config),photo,None,legacy,{"Tomato"})
    legacy.assert_not_called()
    assert result["species"]=="Jade" and "condition" not in result
    ranked=local_v2.json.loads(result["candidates"])
    assert [(c["common"],c["score"]) for c in ranked]==[("Jade",.99),("Tomato",.01)]
    restricted=dict(config,allow={"Jade":["Jade|symptom"]})
    assert local_v2.assess((net,restricted),photo,None,legacy,{"Tomato"})["status"]=="partial"


def test_abstain_and_conflict():
    net=Mock(side_effect=[([[.55,.45]],None),([[.99,.01]],None),([[.01,.99]],None)])
    assert local_v2.assess((net,config),photo,None,None,set())["status"]=="unknown"
    assert local_v2.assess((net,config),photo,photo,None,set())["status"]=="conflict"


def test_match_and_rollback(tmp_path):
    net=Mock(return_value=([[.01,.99]],[[.003,.997]]))
    assert local_v2.assess((net,config),photo,None,None,set())["condition"]=="late blight"
    assert local_v2.load(tmp_path,"v1") is None
    assert local_v2.load(tmp_path,"missing") is None
    assert local_v2.assess(None,photo,None,None,set())["status"]=="unavailable"
