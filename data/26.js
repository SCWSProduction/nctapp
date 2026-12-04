window.NCT_ROUTES = window.NCT_ROUTES || [];
window.NCT_ROUTES.push({
  "route": "26",
  "operators": ["NCT","KST"],
  "circular": true,
  "full_fare": "$5.8",
  "via_zh": "八水站、八水西",
  "via_en": "Pak Shui Station, Pak Shui West",
  "termini": {"y":{"short_zh":"中木市中心","full_en":"Chung Muk Central B/T","short_en":"Chung Muk Central","full_zh":"中木市中心總站"},"z":{"short_zh":"新聯灣","full_en":"San Luen Bay","short_en":"San Luen Bay","full_zh":"新聯灣"}},
  "notes": {"zh":[],"en":[]},
  "y": {
    "dest": {"short_zh":"新聯灣","full_en":"San Luen Bay","short_en":"San Luen Bay","full_zh":"新聯灣"},
    "headways": {
      "Mon-Fri": ["06:00-07:00: 15","07:00-09:00: 7-10","09:00-15:30: 12","15:30-18:30: 8","18:30-00:00: 15"],
      "Sat": ["06:00-07:00: 15","07:00-09:00: 8-10","09:00-15:30: 15","15:30-18:30: 8","18:30-00:00: 20"],
      "Sun & PH": ["06:00-07:00: 15","07:00-09:00: 10","09:00-15:30: 15","15:30-18:30: 10","18:30-00:00: 20"]
    },
    "departures": {
      "Mon-Fri": {"NCT":["06:00","06:15","06:30","06:45","07:00","09:00","09:12","09:24","09:36","09:48","10:00","10:12","10:24","10:36","10:48","11:00","13:12","13:24","13:36","13:48","14:00","14:12","14:24","14:36","14:48","15:00","15:12","15:24","17:38","17:46","17:54","18:02","18:10","18:18","18:26","20:45","21:00","21:15","21:30","21:45","22:00","22:15","22:30"],"KST":["07:08","07:17","07:27","07:34","07:42","07:51","08:01","08:08","08:16","08:25","08:34","08:42","08:49","08:59","11:12","11:24","11:36","11:48","12:00","12:12","12:24","12:36","12:48","13:00","15:30","15:38","15:46","15:54","16:02","16:10","16:18","16:26","16:34","16:42","16:50","16:58","17:06","17:14","17:22","17:30","18:30","18:45","19:00","19:15","19:30","19:45","20:00","20:15","20:30","22:45","23:00","23:15","23:30","23:45","00:00"]},
      "Sat": {"NCT":["06:00","06:15","06:30","06:45","07:00","09:00","09:15","09:30","09:45","10:00","10:15","10:30","10:45","11:00","13:15","13:30","13:45","14:00","14:15","14:30","14:45","15:00","15:15","15:30","17:38","17:46","17:54","18:02","18:10","18:18","18:26","20:50","21:10","21:30","21:50","22:10","22:30"],"KST":["07:10","07:18","07:27","07:37","07:45","07:54","08:04","08:12","08:20","08:29","08:39","08:48","08:57","11:15","11:30","11:45","12:00","12:15","12:30","12:45","13:00","15:38","15:46","15:54","16:02","16:10","16:18","16:26","16:34","16:42","16:50","16:58","17:06","17:14","17:22","17:30","18:30","18:50","19:10","19:30","19:50","20:10","20:30","22:50","23:10","23:30","23:50","00:00"]},
      "Sun & PH": {"NCT":["06:00","06:15","06:30","06:45","07:00","09:15","09:30","09:45","10:00","10:15","10:30","10:45","11:00","13:15","13:30","13:45","14:00","14:15","14:30","14:45","15:00","15:15","15:30","17:40","17:50","18:00","18:10","18:20","18:30","20:50","21:10","21:30","21:50","22:10","22:30"],"KST":["07:10","07:20","07:30","07:40","07:50","08:00","08:10","08:20","08:30","08:40","08:50","09:00","11:15","11:30","11:45","12:00","12:15","12:30","12:45","13:00","15:40","15:50","16:00","16:10","16:20","16:30","16:40","16:50","17:00","17:10","17:20","17:30","18:50","19:10","19:30","19:50","20:10","20:30","22:50","23:10","23:30","23:50","00:00"]}
    },
    "stops": [
      {"seq":1,"name_zh":"中木市中心總站","name_en":"Chung Muk Central B/T","tags":["中木碼頭","豐堤海灣"],"tags_en":["Chung Muk Ferry","Midwood Heights"],"fare":"$5.8"},
      {"seq":2,"name_zh":"金都會大廈","name_en":"Metropolis Mansion","road":"中木路南","road_en":"Chung Muk Road South","tags":["中木公園"],"tags_en":["Chung Muk Park"],"fare":"$5.8","dt":2},
      {"seq":3,"name_zh":"景灣花園","name_en":"Bayview Gardens","road":"八水路","road_en":"Pak Shui Road","fare":"$5.8"},
      {"seq":4,"name_zh":"激安殿堂","name_en":"Don Don Donki","road":"八水路","road_en":"Pak Shui Road","tags":["翠田邨"],"tags_en":["Tsui Tin Estate"],"fare":"$5.8"},
      {"seq":5,"name_zh":"八水站總站","name_en":"Pak Shui Station B/T","fare":"$5.8","dt":2},
      {"seq":6,"name_zh":"樂和邨樂善樓","name_en":"Lok Shin House, Lok Wo Estate","road":"八水路","road_en":"Pak Shui Road","fare":"$5.8","dt":2},
      {"seq":7,"name_zh":"八水市政大廈","name_en":"Pak Shui Municipal Services Building","road":"八水路","road_en":"Pak Shui Road","fare":"$5.8"},
      {"seq":8,"name_zh":"八水新城碧海","name_en":"Acqua Park II","road":"八水路","road_en":"Pak Shui Road","fare":"$5.8"},
      {"seq":9,"name_zh":"八水郵政局","name_en":"Pak Shui Post Office","road":"灝德路","road_en":"Ho Tak Road","fare":"$5.8"},
      {"seq":10,"name_zh":"八水法院","name_en":"Pak Shui Law Courts","road":"灝廉路","road_en":"Ho Lim Road","fare":"$5.8"},
      {"seq":11,"name_zh":"八水廣場總站","name_en":"Pak Shui Plaza B/T","fare":"$5.8","dt":2},
      {"seq":12,"name_zh":"八水貿易廣場","name_en":"Pak Shui Trade Square","road":"八水路","road_en":"Pak Shui Road","fare":"$5.8","dt":2},
      {"seq":13,"name_zh":"新聯灣購物中心","name_en":"Link Walk","road":"聯新路","road_en":"Luen San Road","fare":"$5.8"},
      {"seq":14,"name_zh":"新聯灣天主教小學","name_en":"San Luen Bay Catholic Primary School","road":"聯新路","road_en":"Luen San Road","fare":"$5.8","dt":-0.5},
      {"seq":15,"name_zh":"新聯灣十座","name_en":"San Luen Bay Block 10","road":"南聯道","road_en":"Nam Luen Road","fare":"$5.8","dt":-0.5},
      {"seq":16,"name_zh":"新聯灣十五座","name_en":"San Luen Bay Block 15","road":"南聯道","road_en":"Nam Luen Road","fare":"$5.8","dt":-0.5},
      {"seq":17,"name_zh":"新聯灣一座","name_en":"San Luen Bay Block 1","road":"南聯道","road_en":"Nam Luen Road","fare":"$5.8","dt":-0.5},
      {"seq":18,"name_zh":"新聯灣六座","name_en":"San Luen Bay Block 6","road":"南聯道","road_en":"Nam Luen Road","fare":"$5.8","dt":-0.5},
      {"seq":19,"name_zh":"新聯灣八座","name_en":"San Luen Bay Block 8","road":"聯城路","road_en":"Luen Shing Road","fare":"$5.8","dt":-0.5},
      {"seq":20,"name_zh":"新聯灣購物中心","name_en":"Link Walk","road":"聯新路","road_en":"Luen San Road","fare":"$5.8","dt":-0.5},
      {"seq":21,"name_zh":"八水貿易廣場","name_en":"Pak Shui Trade Square","road":"八水路","road_en":"Pak Shui Road","fare":"$5.8"},
      {"seq":22,"name_zh":"八水西站","name_en":"Pak Shui West Station","road":"灝和路","road_en":"Ho Wo Road","fare":"$5.8"},
      {"seq":23,"name_zh":"八水廣場總站","name_en":"Pak Shui Plaza B/T","fare":"$5.8","dt":2},
      {"seq":24,"name_zh":"八水政府合署","name_en":"Pak Shui Government Offices","road":"灝民街","road_en":"Ho Man Street","fare":"$5.8","dt":2},
      {"seq":25,"name_zh":"八水中央公園","name_en":"Pak Shui Central Park","road":"灝德路","road_en":"Ho Tak Road","fare":"$5.8"},
      {"seq":26,"name_zh":"明德花園","name_en":"Ming Tak Garden","road":"灝德路","road_en":"Ho Tak Road","fare":"$5.8"},
      {"seq":27,"name_zh":"八水新城迎海","name_en":"Acqua Park I","road":"八水路","road_en":"Pak Shui Road","tags":["明福花園"],"tags_en":["Ming Fook Garden"],"fare":"$5.8"},
      {"seq":28,"name_zh":"八水站","name_en":"Pak Shui Station","road":"八水路","road_en":"Pak Shui Road","fare":"$5.8"},
      {"seq":29,"name_zh":"翠田邨翠迎樓","name_en":"Tsui Ying House, Tsui Tin Estate","road":"八水路","road_en":"Pak Shui Road","fare":"$5.8"},
      {"seq":30,"name_zh":"八水中心","name_en":"Pak Shui Centre","road":"八水路","road_en":"Pak Shui Road","fare":"$5.8"},
      {"seq":31,"name_zh":"景灣花園","name_en":"Bayview Gardens","road":"中木路南","road_en":"Chung Muk Road South","fare":"$5.8"},
      {"seq":32,"name_zh":"金都會大廈","name_en":"Metropolis Mansion","road":"中木路南","road_en":"Chung Muk Road South","tags":["中木公園"],"tags_en":["Chung Muk Park"],"fare":"$5.8"},
      {"seq":33,"name_zh":"中木市中心總站","name_en":"Chung Muk Central B/T","tags":["中木碼頭","豐堤海灣"],"tags_en":["Chung Muk Ferry","Midwood Heights"],"fare":"$5.8","dt":2}
    ]
  }
});