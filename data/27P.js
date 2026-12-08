window.NCT_ROUTES = window.NCT_ROUTES || [];
window.NCT_ROUTES.push({
  "route": "27P",
  "operators": ["NCT"],
  "full_fare": "$5.8",
  "via_zh": "中木市中心",
  "via_en": "Chung Muk Central",
  "termini": {"y":{"short_zh":"中木車廠","short_en":"NCT Chung Muk Depot","full_zh":"新城市交通車廠","full_en":"NCT Chung Muk Depot"},"z":{"short_zh":"上門大學","short_en":"University of Sheung Mun","full_zh":"上門大學巴士總站","full_en":"University of Sheung Mun B/T"}},
  "notes": {"zh":["只於星期一至六上午繁忙時間單向由新城市交通車廠開往上門大學（星期日及公眾假期不設服務）；起點位於中木車廠街，並非永盛街中木工業邨站。"],"en":["Operates one-way from NCT Chung Muk Depot to University of Sheung Mun during Mon-Sat AM peak only (no service on Sun & PH). The starting stop is on Chung Muk Depot Street, not at Chung Muk Industrial Estate on Wing Shing Street."]},
  "y": {
    "dest": {"short_zh":"上門大學","short_en":"University of Sheung Mun","full_zh":"上門大學巴士總站","full_en":"University of Sheung Mun B/T"},
    "headways": {
      "Mon-Fri": ["08:00-08:30: 15"],
      "Sat": ["08:00-08:15: 15"]
    },
    "departures": {
      "Mon-Fri": {"NCT":["08:00","08:15","08:30"]},
      "Sat": {"NCT":["08:00","08:15"]}
    },
    "stops": [
      {"seq":1,"name_zh":"新城市交通車廠","name_en":"NCT Chung Muk Depot","road":"中木車廠街","road_en":"Chung Muk Depot Street","fare":"$5.8"},
      {"seq":2,"name_zh":"永達街","name_en":"Wing Tat Street","road":"永達街","road_en":"Wing Tat Street","fare":"$5.8"},
      {"seq":3,"name_zh":"中木市中心總站","name_en":"Chung Muk Central B/T","fare":"$5.8"},
      {"seq":4,"name_zh":"上門大學—阿導夫人藝術設計學院","name_en":"University of Sheung Mun - Ms. Adol Fine Art and Design Institute","road":"灝興路","road_en":"Ho Hing Road","fare":"$5.8"},
      {"seq":5,"name_zh":"上門大學巴士總站","name_en":"University of Sheung Mun B/T","fare":"$5.8"}
    ]
  }
});
