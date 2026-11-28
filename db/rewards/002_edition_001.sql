INSERT INTO rewards_campaigns (id,edition,config) VALUES (
  'e0c79620-315b-4c97-8c9f-29c35e824001',1,
  '{
    "title":"KiloMystery Rewards",
    "description":"",
    "prize":"iPhone 18 Pro",
    "images":[],
    "prizeValueCents":0,
    "prizeCostCents":0,
    "goalGrams":2000000,
    "winners":1,
    "channels":["web","297072918529"],
    "ticketMode":null,
    "overflow":null,
    "refundMode":"refunded_quantity",
    "rules":{"version":"","url":"","sha256":""},
    "reviewHours":null,
    "thresholds":[500000,1000000,1500000,1800000,1900000,1950000,2000000],
    "ticketTable":{"1000":1,"2000":3,"3000":5,"4000":7,"5000":10,"6000":13,"7000":16,"8000":19,"9000":22,"10000":30,"explorer":50},
    "variants":{
      "52045370360146":{"label":"Standard 1 kg","sku":"STD-1KG","grams":1000,"ticketKey":"1000"},
      "52045370392914":{"label":"Standard 2 kg","sku":"STD-2KG","grams":2000,"ticketKey":"2000"},
      "52045370425682":{"label":"Standard 3 kg","sku":"STD-3KG","grams":3000,"ticketKey":"3000"},
      "52045370458450":{"label":"Standard 5 kg","sku":"STD-5KG","grams":5000,"ticketKey":"5000"},
      "52045370491218":{"label":"Standard 10 kg","sku":"STD-10KG","grams":10000,"ticketKey":"10000"},
      "52045402571090":{"label":"Premium 1 kg","sku":"PRM-1KG","grams":1000,"ticketKey":"1000"},
      "52045402603858":{"label":"Premium 2 kg","sku":"PRM-2KG","grams":2000,"ticketKey":"2000"},
      "52045402636626":{"label":"Premium 3 kg","sku":"PRM-3KG","grams":3000,"ticketKey":"3000"},
      "52045402669394":{"label":"Premium 5 kg","sku":"PRM-5KG","grams":5000,"ticketKey":"5000"},
      "52045402702162":{"label":"Premium 10 kg","sku":"PRM-10KG","grams":10000,"ticketKey":"10000"},
      "52089141363026":{"label":"Explorer Box 15+1 kg","sku":"EXP-15KG","grams":15000,"bonusGrams":1000,"ticketKey":"explorer"}
    },
    "explorer":{"grams":15000,"bonusGrams":1000,"ticketKey":"explorer"}
  }'::jsonb
);
