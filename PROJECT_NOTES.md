# NCTAPP 路線資料維護守則

> 本文件供維護路線資料（`data/*.js`）及特別線機制時查閱；地標 Tag、行車時間 `"dt"`、鄰近黑名單及客量性格已集中於 [assets/js/rules.js](assets/js/rules.js) 管理。

---

## 1. 資料來源與檔案規則
- **唯一資料來源**：`data/*.js`（每條路線一個檔，以 `window.NCT_ROUTES.push({...})` 寫入），並於 `index.html` 加入 `<script>` 標籤；切勿另外建立 `routes.js` 或重複 `.json`。
- **Wiki 來源**：`https://sheung-mun-city.fandom.com/zh-hk/`
- **停辦路線**：已取消／停辦路線一律不收錄（如 `11H`、`11X`、`K11`、`K11S`）。

---

## 2. 路線資料格式與命名規範
- **嚴格單語分離**：中文欄位不可夾雜英文、英文欄位不可夾雜中文（營辦商代碼如 `NCT`/`PIB`/`MB` 及車資除外）。
- **站名與路名**：
  - 站名一律跟從 **NCT 命名**（不保留對家站名或備註），並刪走所有站位／站柱編號如 `(A5)`、`(C1)`、`(P20)`。
  - 路名（如有）同時填 `road` 與 `road_en`。
  - 特定拼寫：`八水灣大道` 必須譯為 `Pak Shui Bay Avenue`（不可寫 `Pak Shui Wan Avenue`）。
- **基本欄位**：
  - `operators`：必須為陣列，聯營線若含 `NCT` 則 **`NCT` 必須排首位**（如 `["NCT", "PIB"]`、`["NCT", "EMB"]`、`["EMB", "PIB"]`；`PIB` = Piaot Bus、`MB` = 米高巴士）。
  - `type`（選填，僅 NCT 路線）：`urban`（預設）、`express`、`night`、`shuwan`、`namkok`、`airport`、`night-airport`、`special`。
  - 方向固定用 `y`（去程）及 `z`（回程），不寫 `direction`。
  - `termini`：分開 `y` / `z` 的短名（`short_zh`/`short_en`）與全名（`full_zh`/`full_en`）。
  - 副標題：`via_zh`/`via_en`（自訂完整副標題可用 `subtitle_zh`/`subtitle_en` 取代 `經：`/`Via:`）。**非 NCT 路線**不顯示「經：」，且 `notes` 一律留空 `{"zh":[],"en":[]}`。
  - 車資：頂層不列分段收費表；分段車資直接寫在各站 `fare`，免費統一寫 `"$0.0"`。
  - 備註（僅 NCT 路線）：寫於 `notes: {"zh":[...],"en":[...]}`（`notes[0]` 顯示於頂部橫幅，其餘入通告彈窗）。
- **時間表**：
  - 日別鍵名統一為：`"Mon-Fri"`、`"Mon-Fri (School Days)"`、`"Mon-Sat"`、`"Sat"`、`"Sat & School Hols"`、`"Sun & PH"`、`"Sat, Sun & PH"`、`"Daily"`。
  - `headways`：純數字或區間（如 `"05:30-06:00: 15"`，不可寫「分鐘」或「MINS」）；連續相接且班距相同的時段須合併為單一區間。
  - `departures`：按日別及營辦商分開列出（如 `"NCT": [...]`、`"PIB": [...]`），時間後不可加括號；浮動間隔展開成逐班時間時須使用固定種子隨機分散，且**頭班車與尾班車必須嚴格對齊該日總時段的最早與最晚時間**。

---

## 3. 中央規則設定檔（`assets/js/rules.js`）
以下規則已全部集中於 [assets/js/rules.js](assets/js/rules.js) 動態計算，各 `data/*.js` 路線檔**無須**再填寫 `dt`、`tags` 或 `tags_en`：
- **地標 Tag 規則（`LANDMARK_TAG_RULES`）**：僅套用於 NCT 路線，並自動排除該路線方向本身已停靠的精確站名。
- **行車時間 `"dt"` 規則**：基本每站時間為通宵線（`N*`）`1.0` 分鐘／站、其他路線 `1.5` 分鐘／站；額外加減分鐘由 `DT_STOP_ADJUST`、`DT_ADJACENT_GROUPS`、`DT_SEGMENT_PAIRS` 疊加計算。
- **鄰近路線推斷黑名單（`NEARBY_BLACKLIST`）**：雙向互斥的站點／區域組合。
- **路線載客量性格表（`ROUTE_DEMAND`）**：支援 `陰`（爆人疏車）、`面`（少人密車）、`頹`（無人又疏）、`常`（預設）、`假`（週末及紅日多人）、`散`（散場線，頭站即滿）、`聚`（樞紐站集中上落）。

---

## 4. 特別線分拆與顯示規則

### 4.1 NCT 特別線（`11K` / `11K*` 範例）
- **正線 `11K`**：時間表列全部班次，經青山醫院班次加 `†`。
- **特別線 `11K*`**（`data/11K_special.js`）：`type: "special"`（白底紅底線徽章），站表含 `青山醫院` (`Castle Peak Hospital`)，副標題用 `subtitle_zh`/`subtitle_en`（`途經青山醫院班次` / `Via Castle Peak Hospital`），時間表只列 `11K*` 班次。

### 4.2 非 NCT 特別班次機制（`15K*` / `20*` / `22M*` / `37*`）
- **編號與徽章**：路線編號末尾打星（如 `"15K*"`），**不加** `type: "special"`（沿用非 NCT 灰底徽章，無紅底線）。若同一主線有多組特班，各自加唯一 `"id"`（如 `"15K_paktin"`、`"15K_cm"`）。
- **標題與副標題**：特別標示直接接於主標題黑色大字之後（預設 `（特別班次）` / ` (Special)`，亦可用 `special_zh` / `special_en` 自訂如 `經柏田邨`、`不經八水博覽館`）；下方灰字維持顯示 `資料由 sheung-mun-city.fandom.com 提供`。
- **ETA 混合機制**：主線與其所有同方向 `*` 特班在共同停靠站**靜默混合計算 ETA**（依各自站表行車時間起算），**不加** `（特別班次）`／`（常規）` 等括號標籤；從主線拆出的特班時段（如 `15K` 經柏田邨班次）須自正線 `departures` 移除以免重複計算。

### 4.3 八水博覽館活動散場線（`X11` / `X15` / `X20` / `X22` / `X30` / `X32`）
- **編號不打星**；含 `NCT` 者（如 `X11`）設 `type: "special"`，其餘非 NCT 路線維持灰底非 NCT 徽章。
- 無固定時間表（`headways: {}`、`departures: {}`），可填 `timetable_note_zh` / `timetable_note_en` 於時間表彈窗顯示活動散場說明。
