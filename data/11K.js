window.NCT_ROUTES = window.NCT_ROUTES || [];
window.NCT_ROUTES.push({
  "route": "11K",
  "operators": ["NCT","PIB"],
  "full_fare": "$6.7",
  "via_zh": "鹿湖路、富景邨、柏田邨",
  "via_en": "Deer Lake Road, Fu King Estate, Pak Tin Estate",
  "termini": {"y":{"short_zh":"鹿湖站","short_en":"Deer Lake Station","full_zh":"鹿湖站總站","full_en":"Deer Lake Station B/T"},"z":{"short_zh":"南青山","short_en":"South Green Hill Country Park","full_zh":"南青山郊野公園","full_en":"South Green Hill Country Park"}},
  "notes": {"zh":["為配合路線11D及15K加強服務，此路線或會於年初一至初十、中秋節正日、平安夜及暑期平日（七月第三個星期至八月最後一星期）採用星期六、日及公眾假期的時間表，詳情請參閱乘客通告。","此路線在11D的服務時間內，與該線實施聯合班次。"],"en":["In coordination with enhanced services on Routes 11D and 15K, this route may adopt the Sat, Sun \u0026 PH timetable on CNY Days 1-10, Mid-Autumn Festival, Christmas Eve, and summer weekdays (3rd week of July to last week of August). Please refer to passenger notices for details.","Operates with joint headway with Route 11D during 11D\u0027s operating hours."]},
  "y": {
    "dest": {"short_zh":"南青山","short_en":"South Green Hill Country Park","full_zh":"南青山郊野公園","full_en":"South Green Hill Country Park"},
    "headways": {
      "Mon-Fri": ["04:30: -","06:00-18:00: 30","18:00-18:45: 15","18:45-19:20: 35","19:20-21:00: 20","21:00-22:30: 30"],
      "Sat, Sun & PH": ["04:30: -","06:00-06:20: 20","06:20-07:00: 40","07:00-07:20: 20","07:20-08:00: 40","08:00-21:00: 60","21:00-22:30: 30"]
    },
    "departures": {
      "Mon-Fri": {"NCT":["06:30","07:30","08:30","09:30","10:30","11:30","12:30","13:30","14:30","15:30","16:30","17:30","18:15","19:40","20:20","21:00","22:00"],"PIB":["04:30","06:00†","07:00†","08:00†","09:00†","10:00†","11:00†","12:00†","13:00†","14:00†","15:00†","16:00†","17:00†","18:00†","18:30","18:45","19:20†","20:00†","20:40","21:30","22:30"]},
      "Sat, Sun & PH": {"NCT":["06:20","07:20","08:00†","10:00†","12:00†","14:00†","21:30","22:30"],"PIB":["04:30","06:00†","07:00†","09:00†","11:00†","13:00†","15:00†","16:00†","17:00†","18:00†","19:00†","20:00†","21:00","22:00"]}
    },
    "stops": [
      {"seq":1,"name_zh":"鹿湖站總站","name_en":"Deer Lake Station B/T","tags":["鹿湖廣場一期","鹿湖商貿區"],"tags_en":["Deer Lake Plaza Phase 1","Deer Lake CBD"],"fare":"$6.7"},
      {"seq":2,"name_zh":"鹿湖警署","name_en":"Deer Lake Police Station","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$6.7","dt":2},
      {"seq":3,"name_zh":"鹿湖邨景湖樓","name_en":"King Wu House, Luk Wu Estate","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$6.7"},
      {"seq":4,"name_zh":"鹿湖邨興湖樓","name_en":"Hing Wu House, Luk Wu Estate","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$6.7"},
      {"seq":5,"name_zh":"鹿湖交匯處","name_en":"Deer Lake Interchange","fare":"$6.7","dt":1},
      {"seq":6,"name_zh":"綠暉園","name_en":"Greenland Garden","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$6.7","dt":2},
      {"seq":7,"name_zh":"鹿湖匯景酒店","name_en":"Deer Lake Grandview Hotel","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$6.7"},
      {"seq":8,"name_zh":"澔岸居五期","name_en":"Heladeria Gardens Phase 5","road":"鹿湖路","road_en":"Deer Lake Road","tags":["紫湖花園"],"tags_en":["Tsz Wu Garden"],"fare":"$6.7"},
      {"seq":9,"name_zh":"樂湖山莊","name_en":"Lok Wu Villa","road":"鹿湖路","road_en":"Deer Lake Road","tags":["景湖山莊"],"tags_en":["King Wu Villa"],"fare":"$6.7"},
      {"seq":10,"name_zh":"鹿湖中央廣場","name_en":"Deer Lake Central Square","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$6.7"},
      {"seq":11,"name_zh":"富景轉車站","name_en":"Fu King BBI","fare":"$6.7","dt":1},
      {"seq":12,"name_zh":"富盈邨","name_en":"Fu Ying Estate","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7","dt":1},
      {"seq":13,"name_zh":"榮安村","name_en":"Wing On Tsuen","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":14,"name_zh":"柏田邨","name_en":"Pak Tin Estate","road":"北青山路","road_en":"North Green Hill Road","fare":"$6.7"},
      {"seq":15,"name_zh":"柏田廣場","name_en":"Pak Tin Plaza","road":"柏田路","road_en":"Pak Tin Road","fare":"$6.7"},
      {"seq":16,"name_zh":"青林苑青石閣","name_en":"Tsing Shek House, Tsing Lam Court","road":"柏林路","road_en":"Pak Lam Road","fare":"$6.7"},
      {"seq":17,"name_zh":"柏田街市","name_en":"Pak Tin Market","road":"柏田路","road_en":"Pak Tin Road","fare":"$6.7"},
      {"seq":18,"name_zh":"南龍灣別墅","name_en":"Nam Long Villa","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":19,"name_zh":"唐氏新村","name_en":"Tongs Village","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":20,"name_zh":"南青山村","name_en":"Nam Tsing Shan Tsuen","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":21,"name_zh":"芒村","name_en":"Mango Village","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":22,"name_zh":"南青山新村","name_en":"Nam Tsing Shan Sun Tsuen","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":23,"name_zh":"翠雲閣","name_en":"Peak Residence","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":24,"name_zh":"南青山抽水站","name_en":"South Green Hill Pumping Station","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":25,"name_zh":"南青山燒烤場","name_en":"South Green Hill Barbecue Site","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":26,"name_zh":"南青山郊野公園","name_en":"South Green Hill Country Park","fare":"$6.7"}
    ]
  },
  "z": {
    "dest": {"short_zh":"鹿湖站","short_en":"Deer Lake Station","full_zh":"鹿湖站總站","full_en":"Deer Lake Station B/T"},
    "headways": {
      "Mon-Fri": ["06:00-06:30: 15","06:30: -","08:00-09:00: 60","09:00-20:00: 30","20:00-21:40: 20"],
      "Sat, Sun & PH": ["06:00-06:40: 40","06:40-07:00: 20","07:00-07:40: 40","07:40-08:00: 20","08:00-21:00: 60"]
    },
    "departures": {
      "Mon-Fri": {"NCT":["06:00","09:30","10:30","11:30","12:30","13:30","14:30","15:30","16:30","17:30","18:30","19:30","20:20","21:00†","21:40"],"PIB":["06:15","06:30","08:00†","09:00†","10:00†","11:00†","12:00†","13:00†","14:00†","15:00†","16:00†","17:00†","18:00†","19:00†","20:00†","20:40","21:20"]},
      "Sat, Sun & PH": {"NCT":["07:00","07:40","09:00†","11:00†","13:00†","15:00†","17:00†","19:00†","21:00†"],"PIB":["06:00","06:40","08:00†","10:00†","12:00†","14:00†","16:00†","18:00†","20:00†"]}
    },
    "stops": [
      {"seq":1,"name_zh":"南青山郊野公園","name_en":"South Green Hill Country Park","fare":"$6.7"},
      {"seq":2,"name_zh":"南青山燒烤場","name_en":"South Green Hill Barbecue Site","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":3,"name_zh":"南青山抽水站","name_en":"South Green Hill Pumping Station","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":4,"name_zh":"翠雲閣","name_en":"Peak Residence","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":5,"name_zh":"南青山新村","name_en":"Nam Tsing Shan Sun Tsuen","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":6,"name_zh":"南青山村","name_en":"Nam Tsing Shan Tsuen","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":7,"name_zh":"唐氏新村","name_en":"Tongs Village","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":8,"name_zh":"南龍灣別墅","name_en":"Nam Long Villa","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":9,"name_zh":"柏田邨恆柏樓","name_en":"Heng Pak House, Pak Tin Estate","road":"柏田路","road_en":"Pak Tin Road","fare":"$6.7"},
      {"seq":10,"name_zh":"青林苑停車場","name_en":"Tsing Lam Court Carpark","road":"柏田路","road_en":"Pak Tin Road","fare":"$6.7"},
      {"seq":11,"name_zh":"青林苑青風閣","name_en":"Tsing Fung House, Tsing Lam Court","road":"柏田路","road_en":"Pak Tin Road","fare":"$6.7"},
      {"seq":12,"name_zh":"柏田廣場","name_en":"Pak Tin Plaza","road":"柏田路","road_en":"Pak Tin Road","fare":"$6.7"},
      {"seq":13,"name_zh":"柏田邨景柏樓","name_en":"King Pak House, Pak Tin Estate","road":"北青山路","road_en":"North Green Hill Road","fare":"$6.7"},
      {"seq":14,"name_zh":"榮安村","name_en":"Wing On Tsuen","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":15,"name_zh":"富盈邨","name_en":"Fu Ying Estate","road":"南青山路","road_en":"South Green Hill Road","fare":"$6.7"},
      {"seq":16,"name_zh":"富景轉車站","name_en":"Fu King BBI","road":"富景路","road_en":"Fu King Road","fare":"$6.7","dt":1},
      {"seq":17,"name_zh":"鹿湖中央廣場","name_en":"Deer Lake Central Square","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$5.4","dt":1},
      {"seq":18,"name_zh":"景湖山莊","name_en":"King Wu Villa","road":"鹿湖路","road_en":"Deer Lake Road","tags":["樂湖山莊"],"tags_en":["Lok Wu Villa"],"fare":"$5.4"},
      {"seq":19,"name_zh":"紫湖花園","name_en":"Tsz Wu Garden","road":"鹿湖路","road_en":"Deer Lake Road","tags":["澔岸居五期"],"tags_en":["Heladeria Gardens Phase 5"],"fare":"$5.4"},
      {"seq":20,"name_zh":"綠暉園","name_en":"Greenland Garden","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$5.4"},
      {"seq":21,"name_zh":"鹿湖交匯處","name_en":"Deer Lake Interchange","fare":"$5.4","dt":1},
      {"seq":22,"name_zh":"鹿湖邨興湖樓","name_en":"Hing Wu House, Luk Wu Estate","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$5.4","dt":2},
      {"seq":23,"name_zh":"鹿湖邨景湖樓","name_en":"King Wu House, Luk Wu Estate","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$5.4"},
      {"seq":24,"name_zh":"鹿湖警署","name_en":"Deer Lake Police Station","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$5.4"},
      {"seq":25,"name_zh":"鹿湖站總站","name_en":"Deer Lake Station B/T","tags":["鹿湖廣場一期","鹿湖商貿區"],"tags_en":["Deer Lake Plaza Phase 1","Deer Lake CBD"],"fare":"$5.4","dt":2}
    ]
  }
});
