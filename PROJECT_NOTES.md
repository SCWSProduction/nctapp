# NCTAPP 路線資料維護守則

> 本文件供維護路線資料（`data/*.js`）及特別線機制時查閱；地標 Tag、行車時間 `"dt"`、鄰近黑名單及客量性格已集中於 [assets/js/rules.js](assets/js/rules.js) 管理。

---

## 1. 資料來源與檔案規則
- **唯一資料來源**：`data/*.js`（每條路線一個檔，以 `window.NCT_ROUTES.push({...})` 寫入），並於 `index.html` 加入 `<script>` 標籤；切勿另外建立 `routes.js` 或重複 `.json`。
- **Wiki 來源**：`https://sheung-mun-city.fandom.com/zh-hk/wiki/Main_Page`
- **停辦路線**：已取消／停辦路線一律不收錄（如 `11H`、`11X`、`K11`、`K11S`）。

---

## 2. 路線資料格式與命名規範
- **嚴格單語分離**：中文欄位不可夾雜英文、英文欄位不可夾雜中文（營辦商代碼如 `NCT`/`PIB`/`MB` 及車資除外）。
- **站名與路名**：
  - 站名一律跟從 **NCT 命名**（不保留對家站名或備註），並刪走所有站位／站柱編號如 `(A5)`、`(C1)`、`(P20)`。
  - **副站名連接符號規範**：中文站名一律用 em dash `—` 且前後無空格（如 `富景轉車站—富欣樓`、`上門大學—阿導夫人藝術設計學院`）；英文站名一律用 ASCII hyphen `-`（如 `Fu King BBI - Fu Yan House`、`AcquaVista-Expo`）。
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
- **地標 Tag 規則（`LANDMARK_TAG_RULES`）**：僅套用於 NCT 路線，並經 `normalizeTagStopName`（去除符號及 `巴士總站`／`總站`／`正門`／`南門`／`北門`／`東門`／`西門` 等尾綴）排除該路線方向本身已停靠的同源站名。
- **行車時間 `"dt"` 規則**：基本每站時間為通宵線（`N*`）`1.0` 分鐘／站、其他路線 `1.5` 分鐘／站；額外加減分鐘由 `DT_STOP_ADJUST`、`DT_GROUPS`、`DT_ADJACENT_GROUPS`、`DT_SEGMENT_PAIRS` 疊加計算。
- **鄰近路線推斷黑名單（`NEARBY_BLACKLIST`）**：雙向互斥的站點／區域組合。
- **路線性格、營辦商特性及飛車狂（`ROUTE_DEMAND` / `OP_TRAITS` / `RG_CONFIG`）**：
  - 載客性格（`type`）：`normal`（預設）、`starved`（陰乾爆客）、`dead`（頹線少客）、`vanity`（面子工程，建議搭 `reliable`）、`holiday`（假日線）、`dispersal`（散場線，`X*` 自動預設）、`hub`（樞紐線，支援 `{ type: "hub", hubs: [...], fillDir: "y"|"z" }`，去程灌水／回程倒水）、`commuter`（睡城線，支援 `{ type: "commuter", outDir: "y"|"z" }`，朝繁出城爆、晚繁反轉）。
  - 運行性格（`traits`，可疊加並支援 `{ trait, ops: [...] }` 指定營辦商）：`speedster`（飛車王）、`turtle`（龜速王）、`flaky`（甩底王）、`cut`（消失法術，直接斬班無預定時間）、`reliable`（保班次）、`spam`（繁時／日間隨機插隊加開實時車）、`vintage`（老爺車，壞車機率大增）。
  - 營辦商全局規則（`OP_TRAITS`）：目前 `KST` 全線（`13*` 及 `42*` 系除外）套用 `vintage`。
  - 單人飛車狂（`RG_CONFIG`）：`PIB` 司機 `rg` 每日隨機出更於 `22M`/`23B`（日更）或 `N23`（夜更），全城同時最多只開一班車，極速過站並令後車負荷急升。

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

---

## 5. ETA 模擬與顯示規則（`assets/js/eta.js` / `views.js` / `detail.js`）
- **單一狀態標籤原則**：每班車最多只顯示一個狀態 Tag（如 `延遲開出`、`行車緩慢`、`預定班次`、`尾班車`、`壞車`），不會同時疊加多個狀態。
- **延遲與非 NCT 處理**：
  - 僅 **NCT 班次**會顯示 `延遲開出`／`行車緩慢` 標籤，以及 3 級載客量徽章（只限已開出實時班次，並以車輛當前所在站 `curStopIdx` 計算）。
  - **非 NCT 班次**不顯示載客量、亦不顯示 `延遲開出`／`行車緩慢`；若班次遲開，於實際開出前仍維持顯示原定預定時間，並於詳情頁「預定班次」右側顯示營辦商牌（如 `KST`、`PIB`）。
- **特別班次獨立過濾與尾班車標籤**：
  - 列表卡（首頁／收藏／內頁鄰近路線）只顯示該路線／班次**本身**的 `ownFirstEta`；開啟 filter 時亦嚴格以本身是否有車（`hasOwnEta`）判定，避免無車特班借正線 ETA 刷屏。
  - 路線詳情頁仍保留正班與特班（如 `11K` 與 `11K*`）共用班次模擬及混合顯示，並嚴格區分 `isOwnLastBus`——只有屬於當前檢視路線自身的尾班車才顯示 `尾班車`／`尾班` 標籤。
  - 通宵線（`N*`）於 20:00–23:59 會預讀翌日 00:xx 起班次；路線詳情頁巴士圖示按 `RG彩蛋 (assets/rg.png) > 尾班 > 慢車 > 正常 > 非 NCT > 服務中斷` 優先序著色，右上角車數圓點跟隨主狀態色。
  - **開發人員模式（`devMode`）**：於設定彈窗最底連按版本號 5 下開關（頂部顯示紫色 `DEV` 橫幅），開啟後全線解鎖 3 級載客量、延遲／慢車／壞車標籤及地標 Tag，並顯示路線性格／已斬班次（`cut`）、各班次底牌（`RG`/`GHOST`/`SPAM`/`TURTLE`/`JAM`/`FAST`/`BD`）及行程步行除錯數據。
- **外部卡片上限**：首頁／收藏／搜尋卡片的 ETA 行最多顯示 2 個 Tag（狀態／客量／時間標籤）。

---

## 6. 程式碼架構與 PWA 快取守則
- **Zero-build 靜態架構**：必須同時支援 `file://` 直接開啟及靜態託管／iOS Safari PWA，不可引入需打包（build step）才能運作的語法。
- **CSS 分檔**：`assets/css/base.css`、`views.css`、`detail.css`、`nav.css`（全數 UTF-8 without BOM）。
- **JS 分檔**：`assets/js/rules.js`、`core.js`、`nearby.js`、`eta.js`、`views.js`、`nav.js`、`detail.js`、`modals.js`、`main.js`。
- **PWA 快取更新與觸覺回饋**：每次修改 `index.html`、`css` 或 `js` 後，須同步遞增 `index.html` 的 `data-app-version` 及對應資源的 `?v=` 查詢參數，讓 `initPwaVersionGuard` 自動觸發更新；主要圓形按鈕與搜尋鍵盤支援 Android `navigator.vibrate()` 及 iOS Safari 透明 `<input type="checkbox" switch>` 觸覺回饋。
