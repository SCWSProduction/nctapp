window.NCT_ROUTES = window.NCT_ROUTES || [];
window.NCT_ROUTES.push({
  "route": "11C",
  "operators": ["NCT","PIB"],
  "full_fare": "$5.4",
  "via_zh": "東湖邨、澔岸居、虹景海岸",
  "via_en": "Tung Wu Estate, Heladeria Gardens, Rainbow View",
  "termini": {"y":{"short_zh":"鹿湖站","short_en":"Deer Lake Station","full_zh":"鹿湖站總站","full_en":"Deer Lake Station B/T"},"z":{"short_zh":"柏田邨","short_en":"Pak Tin Estate","full_zh":"柏田邨總站","full_en":"Pak Tin Estate B/T"}},
  "notes": {"zh":["往柏田邨方向於星期一至五下午繁忙時間不設服務，請改乘11P或11S線；往鹿湖站方向於星期一至五上午繁忙時間不設服務，請改乘11P或11S線。"],"en":["No service towards Pak Tin Estate during Mon-Fri PM peak (take Route 11P or 11S); no service towards Deer Lake Station during Mon-Fri AM peak (take Route 11P or 11S)."]},
  "y": {
    "dest": {"short_zh":"柏田邨","short_en":"Pak Tin Estate","full_zh":"柏田邨總站","full_en":"Pak Tin Estate B/T"},
    "headways": {
      "Mon-Fri": ["06:30-08:30: 20","08:30-16:15: 15","20:00-00:00: 12","00:00-00:30: 15"],
      "Sat": ["06:30-09:30: 20","09:30-16:00: 15","16:00-20:00: 10","20:00-00:30: 15"],
      "Sun & PH": ["06:30-16:30: 20","16:30-00:30: 12"]
    },
    "departures": {
      "Mon-Fri": {"NCT":["06:50","07:30","08:10","08:45","09:15","09:45","10:15","10:45","11:15","11:45","12:15","12:45","13:15","13:45","14:15","14:45","15:15","15:45","16:15","20:00","20:24","20:48","21:12","21:36","22:00","22:24","22:48","23:12","23:36","00:15"],"PIB":["06:30","07:10","07:50","08:30","09:00","09:30","10:00","10:30","11:00","11:30","12:00","12:30","13:00","13:30","14:00","14:30","15:00","15:30","16:00","20:12","20:36","21:00","21:24","21:48","22:12","22:36","23:00","23:24","23:48","00:00","00:30"]},
      "Sat": {"NCT":["06:50","07:30","08:10","08:50","09:30","10:00","10:30","11:00","11:30","12:00","12:30","13:00","13:30","14:00","14:30","15:00","15:30","16:00","16:20","16:40","17:00","17:20","17:40","18:00","18:20","18:40","19:00","19:20","19:40","20:00","20:30","21:00","21:30","22:00","22:30","23:00","23:30","00:00","00:30"],"PIB":["06:30","07:10","07:50","08:30","09:10","09:45","10:15","10:45","11:15","11:45","12:15","12:45","13:15","13:45","14:15","14:45","15:15","15:45","16:10","16:30","16:50","17:10","17:30","17:50","18:10","18:30","18:50","19:10","19:30","19:50","20:15","20:45","21:15","21:45","22:15","22:45","23:15","23:45","00:15"]},
      "Sun & PH": {"NCT":["06:50","07:30","08:10","08:50","09:30","10:10","10:50","11:30","12:10","12:50","13:30","14:10","14:50","15:30","16:10","16:42","17:06","17:30","17:54","18:18","18:42","19:06","19:30","19:54","20:18","20:42","21:06","21:30","21:54","22:18","22:42","23:06","23:30","23:54","00:18"],"PIB":["06:30","07:10","07:50","08:30","09:10","09:50","10:30","11:10","11:50","12:30","13:10","13:50","14:30","15:10","15:50","16:30","16:54","17:18","17:42","18:06","18:30","18:54","19:18","19:42","20:06","20:30","20:54","21:18","21:42","22:06","22:30","22:54","23:18","23:42","00:06","00:30"]}
    },
    "stops": [
      {"seq":1,"name_zh":"鹿湖站總站","name_en":"Deer Lake Station B/T","tags":["鹿湖廣場一期","鹿湖商貿區"],"tags_en":["Deer Lake Plaza Phase 1","Deer Lake CBD"],"fare":"$5.4"},
      {"seq":2,"name_zh":"鹿湖警署","name_en":"Deer Lake Police Station","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$5.4","dt":2},
      {"seq":3,"name_zh":"鹿湖邨景湖樓","name_en":"King Wu House, Luk Wu Estate","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$5.4"},
      {"seq":4,"name_zh":"鹿湖邨興湖樓","name_en":"Hing Wu House, Luk Wu Estate","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$5.4"},
      {"seq":5,"name_zh":"鹿湖交匯處","name_en":"Deer Lake Interchange","fare":"$5.4","dt":1},
      {"seq":6,"name_zh":"雅逸軒","name_en":"Nga Yat Islands","road":"北涌圍路","road_en":"Pak Chung Wai Road","fare":"$5.4","dt":2},
      {"seq":7,"name_zh":"佑欣園","name_en":"Yau Yan Garden","road":"北涌圍路","road_en":"Pak Chung Wai Road","fare":"$5.4"},
      {"seq":8,"name_zh":"頌湖坊","name_en":"Chung Wu Square","road":"北涌圍路","road_en":"Pak Chung Wai Road","fare":"$5.4"},
      {"seq":9,"name_zh":"東湖邨湖濱樓","name_en":"Wu Bun House, Tung Wu Estate","road":"東影路","road_en":"Tung Ying Road","fare":"$5.4"},
      {"seq":10,"name_zh":"東湖巴士總站","name_en":"Tung Wu Bus Terminus","road":"東影路","road_en":"Tung Ying Road","fare":"$5.4"},
      {"seq":11,"name_zh":"東湖邨湖泊樓","name_en":"Wu Pok House, Tung Wu Estate","road":"東影路","road_en":"Tung Ying Road","fare":"$5.4"},
      {"seq":12,"name_zh":"澔岸居一期","name_en":"Heladeria Gardens Phase 1","road":"東運路","road_en":"Tung Wan Road","fare":"$5.4"},
      {"seq":13,"name_zh":"澔薈","name_en":"Heladeria Plaza","road":"東進路","road_en":"Tung Chun Road","fare":"$5.4","dt":-0.5},
      {"seq":14,"name_zh":"澔岸居二期","name_en":"Heladeria Gardens Phase 2","road":"東進路","road_en":"Tung Chun Road","fare":"$5.4","dt":-0.5},
      {"seq":15,"name_zh":"虹景海岸紫雲居","name_en":"Lavender Towers, Rainbow View","road":"北青山路","road_en":"North Green Hill Road","fare":"$5.4","dt":-1},
      {"seq":16,"name_zh":"虹景海岸藍天居","name_en":"Azure Towers, Rainbow View","road":"北青山路","road_en":"North Green Hill Road","fare":"$5.4","dt":-1},
      {"seq":17,"name_zh":"虹景海岸紅葉居","name_en":"Crimson Towers, Rainbow View","road":"北青山路","road_en":"North Green Hill Road","fare":"$5.4","dt":-1},
      {"seq":18,"name_zh":"柏田站總站","name_en":"Pak Tin Station B/T","fare":"$5.4"},
      {"seq":19,"name_zh":"柏田邨景柏樓","name_en":"King Pak House, Pak Tin Estate","road":"北青山路","road_en":"North Green Hill Road","fare":"$5.4"},
      {"seq":20,"name_zh":"柏田邨恆柏樓","name_en":"Heng Pak House, Pak Tin Estate","road":"柏田路","road_en":"Pak Tin Road","fare":"$5.4"},
      {"seq":21,"name_zh":"青林苑停車場","name_en":"Tsing Lam Court Carpark","road":"柏田路","road_en":"Pak Tin Road","fare":"$5.4"},
      {"seq":22,"name_zh":"青林苑青風閣","name_en":"Tsing Fung House, Tsing Lam Court","road":"柏田路","road_en":"Pak Tin Road","fare":"$5.4"},
      {"seq":23,"name_zh":"青林苑青泉閣","name_en":"Tsing Chuen House, Tsing Lam Court","road":"柏林路","road_en":"Pak Lam Road","fare":"$5.4"},
      {"seq":24,"name_zh":"柏田邨總站","name_en":"Pak Tin Estate B/T","fare":"$5.4"}
    ]
  },
  "z": {
    "dest": {"short_zh":"鹿湖站","short_en":"Deer Lake Station","full_zh":"鹿湖站總站","full_en":"Deer Lake Station B/T"},
    "headways": {
      "Mon-Fri": ["09:30-16:00: 15","16:00-20:00: 12","20:00-20:30: 15","20:30-23:30: 20"],
      "Sat": ["06:00-08:30: 10","08:30-09:30: 15","09:30-15:30: 20","15:30-19:30: 15","19:30-23:30: 20"],
      "Sun & PH": ["06:00-08:00: 12","08:00-23:30: 20"]
    },
    "departures": {
      "Mon-Fri": {"NCT":["09:30","10:00","10:30","11:00","11:30","12:00","12:30","13:00","13:30","14:00","14:30","15:00","15:30","16:00","16:24","16:48","17:12","17:36","18:00","18:24","18:48","19:12","19:36","20:00","20:30","21:10","21:50","22:30","23:10"],"PIB":["09:45","10:15","10:45","11:15","11:45","12:15","12:45","13:15","13:45","14:15","14:45","15:15","15:45","16:12","16:36","17:00","17:24","17:48","18:12","18:36","19:00","19:24","19:48","20:15","20:50","21:30","22:10","22:50","23:30"]},
      "Sat": {"NCT":["06:00","06:20","06:40","07:00","07:20","07:40","08:00","08:20","08:45","09:15","09:50","10:30","11:10","11:50","12:30","13:10","13:50","14:30","15:10","15:45","16:15","16:45","17:15","17:45","18:15","18:45","19:15","19:50","20:30","21:10","21:50","22:30","23:30"],"PIB":["06:10","06:30","06:50","07:10","07:30","07:50","08:10","08:30","09:00","09:30","10:10","10:50","11:30","12:10","12:50","13:30","14:10","14:50","15:30","16:00","16:30","17:00","17:30","18:00","18:30","19:00","19:30","20:10","20:50","21:30","22:10","22:50","23:10"]},
      "Sun & PH": {"NCT":["06:00","06:24","06:48","07:12","07:36","08:00","08:20","08:50","09:30","10:10","10:50","11:30","12:10","12:50","13:30","14:10","14:50","15:30","16:10","16:50","17:30","18:10","18:50","19:30","20:10","20:50","21:30","22:10","22:50","23:30"],"PIB":["06:12","06:36","07:00","07:24","07:48","08:10","08:30","09:10","09:50","10:30","11:10","11:50","12:30","13:10","13:50","14:30","15:10","15:50","16:30","17:10","17:50","18:30","19:10","19:50","20:30","21:10","21:50","22:30","23:10"]}
    },
    "stops": [
      {"seq":1,"name_zh":"柏田邨總站","name_en":"Pak Tin Estate B/T","fare":"$5.4"},
      {"seq":2,"name_zh":"青林苑青石閣","name_en":"Tsing Shek House, Tsing Lam Court","road":"柏林路","road_en":"Pak Lam Road","fare":"$5.4"},
      {"seq":3,"name_zh":"青林苑停車場","name_en":"Tsing Lam Court Carpark","road":"柏田路","road_en":"Pak Tin Road","fare":"$5.4"},
      {"seq":4,"name_zh":"青林苑青風閣","name_en":"Tsing Fung House, Tsing Lam Court","road":"柏田路","road_en":"Pak Tin Road","fare":"$5.4"},
      {"seq":5,"name_zh":"柏田廣場","name_en":"Pak Tin Plaza","road":"柏田路","road_en":"Pak Tin Road","fare":"$5.4"},
      {"seq":6,"name_zh":"柏田站","name_en":"Pak Tin Station B/T","road":"北青山路","road_en":"North Green Hill Road","fare":"$5.4"},
      {"seq":7,"name_zh":"虹景海岸黃金居","name_en":"Golden Towers, Rainbow View","road":"北青山路","road_en":"North Green Hill Road","fare":"$5.4","dt":-1},
      {"seq":8,"name_zh":"虹景海岸綠翠居","name_en":"Verdant Towers, Rainbow View","road":"北青山路","road_en":"North Green Hill Road","fare":"$5.4","dt":-1},
      {"seq":9,"name_zh":"虹景海岸紫雲居","name_en":"Lavender Towers, Rainbow View","road":"北青山路","road_en":"North Green Hill Road","fare":"$5.4","dt":-1},
      {"seq":10,"name_zh":"鹿湖官立小學","name_en":"Deer Lake Govt Primary School","road":"東進路","road_en":"Tung Chun Road","fare":"$5.4"},
      {"seq":11,"name_zh":"澔岸居三期","name_en":"Heladeria Gardens Phase 3","road":"東進路","road_en":"Tung Chun Road","fare":"$5.4","dt":-0.5},
      {"seq":12,"name_zh":"澔岸居一期","name_en":"Heladeria Gardens Phase 1","road":"東運路","road_en":"Tung Wan Road","fare":"$5.4","dt":-0.5},
      {"seq":13,"name_zh":"東湖邨湖靜樓","name_en":"Wu Ching House, Tung Wu Estate","road":"東晴路","road_en":"Tung Ching Road","fare":"$5.4"},
      {"seq":14,"name_zh":"東湖巴士總站","name_en":"Tung Wu Bus Terminus","road":"東影路","road_en":"Tung Ying Road","fare":"$5.4"},
      {"seq":15,"name_zh":"東湖廣場","name_en":"Tung Wu Plaza","road":"東影路","road_en":"Tung Ying Road","fare":"$5.4"},
      {"seq":16,"name_zh":"頌湖坊","name_en":"Chung Wu Square","road":"北涌圍路","road_en":"Pak Chung Wai Road","fare":"$5.4"},
      {"seq":17,"name_zh":"佑欣園","name_en":"Yau Yan Garden","road":"北涌圍路","road_en":"Pak Chung Wai Road","fare":"$5.4"},
      {"seq":18,"name_zh":"雅逸軒","name_en":"Nga Yat Islands","road":"北涌圍路","road_en":"Pak Chung Wai Road","fare":"$5.4"},
      {"seq":19,"name_zh":"鹿湖交匯處","name_en":"Deer Lake Interchange","fare":"$5.4","dt":1},
      {"seq":20,"name_zh":"鹿湖邨興湖樓","name_en":"Hing Wu House, Luk Wu Estate","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$5.4","dt":2},
      {"seq":21,"name_zh":"鹿湖邨景湖樓","name_en":"King Wu House, Luk Wu Estate","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$5.4"},
      {"seq":22,"name_zh":"鹿湖警署","name_en":"Deer Lake Police Station","road":"鹿湖路","road_en":"Deer Lake Road","fare":"$5.4"},
      {"seq":23,"name_zh":"鹿湖站總站","name_en":"Deer Lake Station B/T","tags":["鹿湖廣場一期","鹿湖商貿區"],"tags_en":["Deer Lake Plaza Phase 1","Deer Lake CBD"],"fare":"$5.4","dt":2}
    ]
  }
});
