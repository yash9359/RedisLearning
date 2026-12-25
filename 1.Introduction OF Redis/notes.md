# 01 · Introduction to Redis

Maan lo tumhari chai ki dukaan ab ek food delivery app par bhi hai. Shaam ke 5 baje hain. **Aarav app kholta hai, chai ka price dekhta hai, OTP se login karta hai aur ek chai order karta hai.** Thodi der baad usse confirmation email milta hai.

Aarav ke liye ye ek simple order tha. Ab isi order ko backend ki taraf se dekhte hain. Shuruaat us sawaal se karte hain jo tum roz dukaan par sunte ho.

## 1. Ek hi price baar-baar register mein kyun dekhein?

**“Bhaiya, chai kitne ki hai?”**

Dukaan ke peeche ek register hai jismein har item ka price likha hai. Tum register kholkar bataate ho, “₹20.” Agla customer bhi yahi poochhta hai. Jab dasvin baar register kholna padta hai, tum counter ke paas ek board par likh dete ho **Chai ₹20**.

Ab jawaab dene se pehle tum board dekhte ho. Koi samose ka price poochhe aur woh board par na mile, toh tum register se dekhkar bata sakte ho.

```mermaid
flowchart LR
    U["Customers"] -->|"Chai kitne ki hai?"| S["Dukaandaar"]
    S -->|"Pehle board dekho"| B["Board · Redis"]
    B -->|"Likha hai · ₹20"| S
    S -->|"Board khaali hai toh price padho"| D[("Backstore register")]
    D -->|"Chai ₹20"| S
    S -->|"Board par bhi likh do"| B
    S -->|"₹20"| U
```

Baar-baar kaam aane wale jawaab ki ek copy aisi jagah rakhna jahaan se use jaldi padh sakein, **caching** kehlaata hai. Board tumhara **cache** hai. Shaam ko chai ka price baar-baar poochha ja raha hai, isliye woh abhi **hot data** hai.

### Dukaan se app tak

App mein tumhari dukaan ki ID **42** hai. Jab Aarav dukaan kholta hai, uska phone backend se restaurant 42 ka menu maangta hai. Agar 1 lakh log wahi menu kholein aur backend har baar database (DB) se menu banaaye, toh DB ko ek hi kaam 1 lakh baar karna padega. Isi load ko hum **read pressure** keh rahe hain.

| Dukaan mein | Backend mein | Kaam |
| --- | --- | --- |
| Customer | User ya client app | Sawaal poochhta hai |
| Dukaandaar | Backend, jaise Node.js server | Decide karta hai ki data kahaan se lena hai |
| Register | Primary database, jaise PostgreSQL ya MongoDB | Product ka official price rakhta hai |
| Board | Redis cache | Baar-baar maange jaane wale data ki copy rakhta hai |

Ab sawaal hai ki backend ka ye board kahaan rahega aur us par sahi dukaan ka menu kaise milega?

## 2. Redis mein menu kaise rakhenge?

Redis ek **in-memory data store** hai. Woh kaam mein aane wala data RAM mein rakhta hai. Hamaari app mein Redis ek alag service hai. Backend usse baat karta hai, bilkul waise hi jaise woh primary database se baat karta hai.

```mermaid
flowchart LR
    U["User"] <-->|"HTTP request aur response"| A["Backend application"]
    A <-->|"Network round trip"| R[("Redis · RAM")]
    A <-->|"Network round trip"| D[("PostgreSQL ya MongoDB")]
    D --- T["Menu ka source of truth"]
```

### Board par naam aur uske saamne jawaab

Agar board par sirf ₹20 likha ho toh kaise pata chalega ki ye chai ka price hai ya samose ka? Isliye hum naam aur uski value saath rakhte hain. Redis mein isi naam ko **key** kehte hain. Hamaari app poora menu ek naam ke neeche rakhegi.

| Hissa | Hamaare example mein | Kaam |
| --- | --- | --- |
| Key | `menu:42` | Restaurant 42 ka menu dhoondhna |
| Value | `[{"item":"chai","price":20}]` | Menu mein kya hai aur kitne ka hai |

Backend `SET` se value likhta hai aur `GET` se use padhta hai. Pehle dono commands ko saath dekho.

```redis
SET menu:42 '[{"item":"chai","price":20}]' EX 300
GET menu:42
```

Pehli line ka matlab hai “ye menu 300 seconds ke liye yaad rakho.” Doosri line ka matlab hai “abhi restaurant 42 ka menu dikhao.” `EX 300` se laga timer 5 minutes chalega. Is timer mein bache hue time ko **TTL (Time To Live)** kehte hain.

`menu:42` mein `menu` data ka type samjhata hai aur `42` restaurant ki ID hai. Colon sirf naming convention hai. Redis isse automatically folder nahi banata. Agar Delhi aur Mumbai mein same restaurant ka price alag hai, toh `menu:42:delhi` aur `menu:42:mumbai` jaisi alag keys chahiye. **Jis input se response badalta hai, use cache key banate waqt dhyaan mein rakho.**

`SET` se JSON save karoge toh Redis use string ki tarah rakhega. Node.js mein likhte waqt `JSON.stringify(menu)` aur padhte waqt `JSON.parse(value)` use kar sakte ho. Missing key ke liye pehle `null` check karo.

Ye commands backend chalaata hai. Ab dekhte hain ki Aarav ke menu kholne par backend pehle `GET` karega ya `SET`.

## 3. Aarav ki pehli request aur agle customer ki request

Maan lo abhi tak kisi ne menu nahi khola. Isliye `menu:42` abhi Redis mein hai hi nahi.

**Pehli request par cache miss hoga.** Backend `GET menu:42` chalaata hai. Redis `nil` deta hai, yaani is key par kuch nahi mila. Backend ab DB se menu laata hai, Redis mein 5 minutes ke liye uski copy rakhta hai aur Aarav ko ₹20 wali chai dikhaata hai.

**Doosri request par cache hit hoga.** Das seconds baad ek aur customer wahi menu kholta hai. Is baar `GET menu:42` se poora menu mil jaata hai. Backend seedha jawaab bhej deta hai. DB se menu dobara banaane ka kaam bach gaya.

```mermaid
sequenceDiagram
    participant U as User
    participant A as Node.js backend
    participant R as Redis
    participant D as Primary DB
    U->>A: Restaurant 42 ka menu
    A->>R: GET menu:42
    alt Cache miss
        R-->>A: nil
        A->>D: Menu padho
        D-->>A: Chai ₹20
        A->>R: SET menu:42 data EX 300
        R-->>A: OK
        A-->>U: Menu mein chai ₹20
    else Cache hit
        R-->>A: Saved menu
        A-->>U: Menu mein chai ₹20
    end
```

Is pattern ko **cache-aside** kehte hain. Backend cache check karta hai aur zaroorat padne par DB se data laakar cache bharta hai. Redis ko apne aap pata nahi hota ki menu kis database ya table se aayega.

### Agar doosri request kisi aur server par aaye toh?

Maan lo traffic sambhaalne ke liye do Node.js servers hain. Server A ne menu save kiya tha. Server B bhi wahi Redis aur wahi key use karta hai, isliye use bhi saved menu mil jaata hai. Ise **shared cache** kehte hain.

```mermaid
flowchart LR
    U1["Aarav"] --> A["Node server A"]
    U2["Agla customer"] --> B["Node server B"]
    A <-->|"Cache check aur save"| R[("Shared Redis · menu:42")]
    B <-->|"Same key par hit"| R
    A -->|"Miss par read"| D[("Menu DB")]
    D -->|"Fresh menu"| A
```

### Kitna kaam bacha aur kitna time laga?

**Numbers se samjho** — 1,00,000 menu requests mein agar 95,000 hits aur 5,000 misses hain, toh hit rate = 95,000 ÷ 1,00,000 × 100 = **95%**. Maan lo har miss par ek DB read hoti hai. Tab menu ki 1,00,000 reads ki jagah sirf 5,000 DB reads hongi. Isse poori app 95% faster hone ka conclusion nahi nikalta.

Maan lo backend aur Redis alag machines par hain. Backend ko command bhejni hai, Redis ko command process karni hai aur result network se waapas aana hai. Is poore aane-jaane ko **round trip** kehte hain. Request aur response mein lagne wali delay ko **latency** kehte hain.

- Simple key lookup mein kaam kam hota hai. Agar pehle menu banane ke liye multiple tables se data jodna padta tha, toh ready menu ki copy milne se woh kaam bach gaya.
- PostgreSQL aur MongoDB bhi frequently used data RAM mein rakh sakte hain. Har DB read mein disk access hona zaroori nahi hai.
- Door ke Redis server, bahut bade response ya bahut saari alag-alag calls se latency badh sakti hai. Cache miss par Redis aur DB dono ka time lag sakta hai.

Ab tak hum maan rahe the ki register aur board dono par ₹20 likha hai. Lekin agar tumne dukaan mein price badal diya, toh app par naya price kab dikhega?

## 4. Price ₹25 ho gaya, lekin app par ab bhi ₹20 hai

Shaam **5:00** baje backend ne menu cache kiya. **5:01** par tumne register mein chai ka price ₹25 kar diya. Redis mein rakhi copy ab bhi ₹20 dikha rahi hai. Is purani copy ko **stale data** kehte hain.

Dono values alag hain, toh final kiski maanenge? Hamaari app mein menu ka official record primary DB mein hai. Isi ko menu ka **source of truth** kehte hain.

### Sirf TTL lagaane par kya hoga?

| Waqt | DB | Redis | Nayi menu request ka result |
| --- | --- | --- | --- |
| 5:00 | ₹20 | Copy save hui, 300 seconds baaki | ₹20 |
| 5:01 | ₹25 | Purani copy, 240 seconds baaki | ₹20 |
| 5:04 | ₹25 | Purani copy, 60 seconds baaki | ₹20 |
| 5:05 | ₹25 | Key expire, ab cache miss | Backend DB se ₹25 laayega |

Timer ne purani copy ki lifetime limit ki, lekin price badalne ki khabar Redis tak nahi pahunchi. Chaar minutes tak galat price dikh sakta hai.

### Price badalte hi purani copy hata dein toh?

DB mein update successful hote hi backend `DEL menu:42` chala sakta hai. Purani copy hataane ko **cache invalidation** kehte hain. Ab agli request ko 5:05 tak rukna nahi padega.

```mermaid
flowchart TD
    A["Owner ne price ₹25 kiya"] --> B["Primary DB mein update"]
    B -->|"Save successful"| C["Backend · DEL menu:42"]
    C --> D["Agli menu request · cache miss"]
    D --> E["Backend DB se ₹25 padhta hai"]
    E --> F["Redis mein fresh menu save karo"]
    F --> G["Customer ko ₹25 dikhao"]
```

Aarav ki screen par pehle se khula menu phir bhi ₹20 dikha sakta hai. Redis se key delete karne par phone ki screen apne aap refresh nahi hoti. Isliye checkout par backend latest price dobara check karega.

### Do aur situations jo real traffic mein aa sakti hain

- Agar Redis unavailable hai toh menu ke liye backend short timeout ke baad DB se read kar sakta hai. DB kitna extra load sambhaal sakta hai, iska bhi dhyaan rakho.
- Agar popular menu expire hote hi 1,000 requests ek saath aayi, toh pehli request ke cache bharne se pehle baaki requests bhi miss kar sakti hain. Ise **cache stampede** kehte hain. Ek approach hai ki same key ki ek request fresh data laaye aur baaki us result ka wait karein.

Aarav ne chai cart mein daal di hai. Checkout ke liye app usse login karne ko kehti hai. Woh **Send OTP** dabaata hai. Ab pehli baar humein Redis mein aisi cheez yaad rakhni hai jo poore restaurant ki jagah sirf ek user se judi hai.

## 5. Send OTP dabaaya toh pehle request kyun gini?

Maan lo network slow hai. Aarav ko turant SMS nahi mila aur usne button kai baar daba diya. Har click par SMS bhejne se pehle backend check karta hai ki is user ne haal hi mein kitni baar OTP maanga hai. Ek time period mein requests ki sankhya par limit lagaane ko **rate limiting** kehte hain.

Hamaari example policy mein pehli request se **10 minutes mein maximum 5 OTP requests** allowed hain. Aarav ki user ID `4` hai. Server A aur Server B dono `rate:otp:user:4` naam ka counter use karenge. Menu mein humne `GET` se value padhi thi. Yahaan har request par `INCR` se value ek badhaayenge.

```mermaid
flowchart TD
    A["OTP request · Server A ya B"] --> B["Shared Redis counter INCR"]
    B --> C{"Pehli request hai?"}
    C -->|"Haan"| D["Expiry 600 seconds lagao"]
    C -->|"Nahi"| E{"Count 5 ya kam hai?"}
    D --> E
    E -->|"Haan"| F["Request allow"]
    E -->|"Nahi"| G["HTTP 429 · Window khatam hone tak wait"]
```

| Pehli request se time | Counter | Result |
| --- | --- | --- |
| 0 min | 1 | Allow, 600-second timer start |
| 2 min | 2 se 5 tak | Chaar aur requests allowed |
| 3 min | 6 | Reject, lagbhag 7 minutes baaki |
| 10 min ke baad | Nayi key par 1 | Nayi window start |

`INCR` missing key ko zero maan kar 1 karta hai. Ye operation **atomic** hai. Agar count 4 hai aur do servers ek saath increment karein, toh ek ko 5 aur doosre ko 6 milega. Dono ko 5 nahi milega.

**Implementation detail** — `INCR` aur pehli expiry set karna alag commands mein karoge toh beech mein server crash hone par counter bina expiry ke reh sakta hai. Redis Lua script se dono ko ek atomic operation mein kar sakte ho. Har request par expiry reset karne se upar wali window ka behaviour badal jaayega.

Yahaan 10 minutes ka timer **requests ginne** ke liye hai. Maan lo Aarav ki pehli request allow ho gayi. Ab jo OTP bheja jaayega, uska apna alag timer hoga.

## 6. Bheja hua OTP kitni der chalega?

Ek baar login verify karne ki koshish ko yahaan **challenge** keh rahe hain. Backend ne is challenge ko ID `challenge7` di. Woh `otp:login:challenge7` par verification ke liye zaroori data, yaani **verifier**, 180 seconds ke liye rakhta hai. Jab Aarav code daalta hai, backend isi data ki madad se code check karta hai.

```mermaid
flowchart LR
    A["0 sec · OTP issue hua"] --> B["90 sec · 90 sec baaki"]
    B --> C["180 sec · Expired"]
    C --> D["GET par nil · Naya OTP chahiye"]
```

90 seconds par request aayi toh code abhi verify ho sakta hai. Sirf `GET` karne se timer reset nahi hota. 180 seconds poore hone par Redis expired key ko missing maanta hai. Memory ki actual safai thodi der baad bhi ho sakti hai.

Ab request limit aur OTP verification ko ek saath dekho.

```mermaid
flowchart TD
    A["User ne OTP maanga"] --> B["Backend ne request limit check ki"]
    B -->|"Allowed"| C["Verifier save karo · EX 180"]
    B -->|"Limit cross"| X["Thodi der baad try karo"]
    C --> D["User ko OTP bhejo"]
    D --> E["User ne code submit kiya"]
    E --> F{"Challenge abhi valid hai?"}
    F -->|"Missing ya expired"| G["Reject karo"]
    F -->|"Haan"| H{"Code match hua?"}
    H -->|"Nahi"| I["Failed attempt count karo"]
    H -->|"Haan"| J["Challenge consume karo · success"]
```

**TTL aur one-time use do alag rules hain.** Agar 30 seconds mein code sahi daal diya, toh timer mein 150 seconds abhi bhi bache hain. Successful verification par challenge turant consume karna hoga. Match aur consume ka step atomic rakho, yaani beech mein doosri request usi code se success na le sake. Wrong attempts ki bhi limit rakho.

| Aarav ne kya kiya? | Request counter | OTP challenge |
| --- | --- | --- |
| Pehli baar OTP maanga | Count 1, timer 10 min | Naya challenge, timer 3 min |
| 30 seconds baad sahi code daala | Count ab bhi 1 | Challenge consume ho gaya |
| Wahi code dobara submit kiya | Naya SMS nahi maanga, count ab bhi 1 | Challenge missing, verification reject |

OTP ne ek baar prove kar diya ki Aarav login kar sakta hai. Ab woh address select kare, cart khole ya order place kare, har click par naya OTP maangna awkward hoga. Backend ko login yaad rakhna padega.

## 7. Agli request par backend Aarav ko kaise pehchaanega?

Login ke baad backend ek **session** banaata hai. Ise login ka temporary record samjho. Hamaare example mein `session:abc123` par `{"userId":4,"role":"user"}` save hota hai. Browser ko cookie mein session ID milti hai.

Maan lo OTP Server A ne verify kiya aur address waali request Server B par pahunchi. Agar session sirf A ki local RAM mein hota, toh B ke paas Aarav ka login record nahi hota. Menu ki tarah yahaan bhi dono servers shared Redis use karte hain.

```mermaid
sequenceDiagram
    participant U as Browser
    participant A as Server A
    participant R as Shared Redis
    participant B as Server B
    U->>A: OTP submit
    A->>A: OTP verify aur consume karo
    A->>R: Session data save karo, TTL 30 min
    A-->>U: Cookie mein session ID
    U->>B: Address request aur cookie
    B->>R: Session ID se lookup
    alt Valid session
        R-->>B: userId 4
        B-->>U: Saved addresses
    else Missing ya expired
        R-->>B: nil
        B-->>U: Dobara login karo
    end
```

- Browser ke paas session ID hai. Server us ID se Redis mein session data dhoondhta hai. `abc123` sirf notes ka example hai.
- Logout par backend `DEL session:abc123` kar sakta hai. Ab Server A aur B dono ko woh session missing milega.
- **Fixed expiry** mein login ke 30 minutes baad session khatam hota hai. **Sliding expiry** mein backend valid activity par timer ko phir se 30 minutes kar sakta hai.
- Valid session ka matlab user abhi screen par active hai, ye zaroori nahi. Online status ke liye last activity ka time alag track kar sakte hain.

Ek important farq yaad rakho. `menu:42` sab customers padh sakte hain. `session:abc123` ek specific login ka record hai. Dono Redis mein hain, lekin backend tay karta hai ki kis request ko kaunsa data milna chahiye.

## 8. Order ho gaya, email ke liye wait kyun karein?

Aarav ne address select kar liya. Checkout par backend ne latest price check kiya. Aarav ne ₹25 confirm kiye aur backend ne order DB mein save kar diya. Ab sirf confirmation email bhejna baaki hai.

Maan lo email service 4 seconds leti hai. Agar backend pehle email bhejega aur phir response dega, toh Aarav ko order save hone ke baad bhi 4 seconds wait karna padega. Is kaam ko background mein bhejne ke liye hum **job queue** use karenge.

```mermaid
flowchart LR
    U["User"] -->|"Order place"| A["Backend · Producer"]
    A -->|"1. Order save"| D[("Orders DB")]
    A -->|"2. Email job daalo"| Q[("Redis List · Queue")]
    A -->|"3. Order confirmed"| U
    Q -->|"Job 101"| W1["Worker 1"]
    Q -->|"Job 102"| W2["Worker 2"]
    W1 --> M["Email service"]
    W2 --> M
```

**Producer** kaam add karta hai. **Queue** pending kaam rakhti hai. **Worker** alag process hai jo job uthakar actual kaam karta hai. Redis yahan pending jobs sambhaal raha hai. Email worker bhejta hai.

Socho Aarav ke order ki email ka naam `job-101` hai aur agle customer ki email ka `job-102`. Dono ko line mein lagaane ke liye Redis ki **List** use kar sakte hain.

```redis
RPUSH demo:queue:email job-101
RPUSH demo:queue:email job-102
LPOP demo:queue:email
LPOP demo:queue:email
```

Khaali list se start karoge toh pehla `LPOP` reply `job-101` aur doosra `job-102` hoga. `RPUSH` right side par add karta hai aur `LPOP` left side se nikaalta hai. Ye **FIFO**, yaani First In, First Out hai. Do workers parallel chalein toh job 102 pehle finish bhi ho sakti hai.

**Agar worker crash ho gaya?** `LPOP` job ko list se hata deta hai. Email bhejne se pehle crash hua toh job kho sakti hai. Important jobs ke liye aisa queue system chahiye jo pending kaam track kare, success par acknowledgement le aur failure par retry kare. Retry mein same email do baar na jaaye, isliye job ID se duplicate processing bhi handle karo.

## 9. Agar ab Redis restart ho jaaye toh kya hoga?

Aarav ka order complete ho gaya. Ab socho agar Redis ka data recover na ho paaye toh kya hoga. Iska jawaab is baat par depend karta hai ki har key mein humne kya rakha tha.

| Key | Kya yaad rakha tha? | Kho gaya toh kya hoga? |
| --- | --- | --- |
| `menu:42` | Menu ki copy | Agli read par DB se phir aa jaayegi |
| `rate:otp:user:4` | OTP requests ka count | Limit waqt se pehle reset ho sakti hai |
| `otp:login:challenge7` | Pending verification ka data | Agar verification baaki tha toh naya code chahiye |
| `session:abc123` | Aarav ka login | Dobara login karna pad sakta hai |
| `queue:email` | Bachi hui email jobs | Agar aur kahin record nahi hai toh email chhoot sakti hai |

Order ka record primary DB mein save hua tha, isliye email job kho jaane par bhi order wahaan milega. **Menu ki copy dobara banaana aasaan hai. Pending kaam dobara dhoondhne ke liye alag se recovery ka plan chahiye.**

### RAM se disk tak

**Persistence** ka matlab hai data ko disk par bhi save karna taaki restart ke baad recover kiya ja sake. Redis mein configuration ke hisaab se ye options milte hain.

| Option | Easy meaning | Kya dhyaan rakhein |
| --- | --- | --- |
| RDB snapshot | Ek waqt par data ki photo save karna | Last snapshot ke baad ke changes chhoot sakte hain |
| AOF, Append Only File | Data badalne wali commands ka log rakhna | Recovery mein log replay hota hai. Recent writes ki safety disk sync settings par depend karti hai |
| Dono ya koi bhi nahi | Workload ke hisaab se choose karna | Dobara ban sakne wale cache aur pending jobs ki needs alag hain |

**Expiry aur eviction mein farq** samjho. Expiry mein time khatam hua. Eviction mein Redis ne configured memory limit aur policy ke hisaab se jagah banaane ke liye key hata di. Isliye 5-minute TTL ka matlab ye guarantee nahi hai ki key poore 5 minutes milegi.

> Databases ke features overlap karte hain. Redis ko primary store ki tarah bhi use kar sakte hain. Menu ke example mein final price primary DB se aata hai aur Redis uski copy rakhta hai.

### Redis kab use karna chahiye?

| Agar problem ye hai | Toh pehle ye socho |
| --- | --- |
| Same expensive read baar-baar ho rahi hai | Cache se kitni reads bachengi aur kitni purani copy acceptable hai? |
| Multiple servers ko same temporary state chahiye | Shared sessions ya TTL wali keys useful ho sakti hain |
| Sabhi servers ko ek counter update karna hai | Atomic increment ya unique members ka Set dekho |
| Slow kaam request ke baad bhi ho sakta hai | Queue aur workers ke saath retry ka plan banao |
| Har request alag hai aur data rarely repeat hota hai | Cache miss zyada honge. Pehle query aur indexes check karo |
| Payment history ya final order record sambhaalna hai | Durable storage, transactions aur recovery ki requirements pehle decide karo |

Redis add karne se RAM ka kharcha, ek aur network call, monitoring aur failure handling bhi aate hain. **Pehle problem identify karo, phir Redis ka role choose karo.**

### Redis ke alternatives aur hosted services

KeyDB, DragonflyDB aur Valkey Redis ke alternatives hain. Upstash ek hosted service ka example hai jahaan provider server management ka kaafi kaam sambhaalta hai. Kisi project mein switch karne se pehle required commands aur client compatibility check karna.

## 10. Redis CLI mein khud try karo

### Experiment 1 · Menu expire hote hue dekho

Docker setup ke baad `redis-cli` mein ye commands ek-ek karke chalaana. Practice ke liye 5 minutes ko 10 seconds kar diya hai.

```redis
SET demo:chai:price 20 EX 10
GET demo:chai:price
TTL demo:chai:price
```

Pehli command ka reply `OK` hai. Turant `GET` karoge toh `"20"` milega. `TTL` par lagbhag `10` ya usse kam seconds dikhenge. Ab 10 seconds se zyada rukkar ye dono commands chalao.

```redis
GET demo:chai:price
TTL demo:chai:price
```

Ab `GET` par `(nil)` aur `TTL` par `-2` milega.

| Command | Matlab |
| --- | --- |
| `SET demo:x 20` | Value likho. Existing value overwrite hogi aur purani expiry bhi hat jaayegi |
| `EXPIRE demo:x 60` | Existing key par 60 seconds ka timer lagao |
| `TTL demo:x` | Bache hue seconds. `-1` ka matlab key hai par expiry nahi. `-2` ka matlab key missing hai |
| `SET demo:x 25 KEEPTTL` | Value badlo aur existing timer rehne do |
| `DEL demo:x` | Key abhi hata do |

### Experiment 2 · Same counter ko do baar badhaao

```redis
SET demo:menu:42:views 0 EX 60
INCR demo:menu:42:views
INCR demo:menu:42:views
TTL demo:menu:42:views
```

Ek minute ke andar commands chalaoge toh pehle `INCR` se `1` aur doosre se `2` milega. `TTL` se dikhega ki timer ab bhi chal raha hai. Yahi counter menu views gin sakta hai. Rate limiting mein isi count ke basis par backend allow ya reject ka decision bhi leta hai.

### Data structures ki quick reference

Menu ke liye humne JSON string use ki, requests ginne ke liye number aur jobs ke liye List. Agar kal app mein favourite restaurants ya ranking add karni ho toh kaunsa structure choose karoge?

| Structure | Kab use karein | Common commands |
| --- | --- | --- |
| String | Price, counter ya poora JSON text | `SET`, `GET`, `INCR` |
| Hash | Ek record ke fields alag se padhne ya badalne hain | `HSET`, `HGET` |
| List | Items ko order mein rakhna hai | `RPUSH`, `LPOP` |
| Set | Unique members chahiye, jaise Aarav ke favourite restaurant IDs | `SADD`, `SISMEMBER` |
| Sorted Set | Har member ka score hai, jaise restaurants ki ranking | `ZADD`, `ZRANGE` |

## 11. Ek order mein Redis ke paanch kaam

```mermaid
flowchart TD
    M["Menu khola · Cache se menu padha"] --> R["Send OTP · Request counter badhaaya"]
    R -->|"Limit ke andar"| O["OTP store · Code verify kiya"]
    O -->|"Sahi code"| S["Session store · Login yaad rakha"]
    S --> C["Checkout · Latest price check kiya"]
    C --> D[("Primary DB · Order save kiya")]
    D --> Q["Job queue · Email ka kaam worker ko diya"]
```

**Cache** ne repeated read bachaayi, **counter** ne SMS requests gini, **OTP** ne login verify kiya, **session** ne login yaad rakha aur **queue** ne email ka kaam worker tak pahunchaaya.

### Khud se check karo

1. Redis mein `menu:42` missing hai. Kya restaurant delete ho gaya?
2. `TTL` ka result `-1` aur `-2` kab aata hai?
3. Server A par login hua, Server B ne user ko kaise pehchaana?
4. OTP ki TTL 180 seconds hai. 30 seconds mein use ho gaya. Kya 40 seconds par phir chalna chahiye?
5. 10-minute window mein 6th request minute 3 par reject hui. Kya ab poore 10 minutes rukna hai?

<details>
<summary>Answers dekho</summary>

1. Missing cache key se restaurant ke baare mein final decision nahi le sakte. Backend primary DB check karega.
2. `-1` par key hai par timer nahi hai. `-2` par key hi nahi hai.
3. Browser ne session ID bheji aur Server B ne shared Redis se session padha.
4. Nahi. Pehli success par challenge consume ho jaana chahiye.
5. Is example mein lagbhag 7 minutes rukna hai. Window pehli request se start hui thi.

</details>

**Agla topic** — Docker se Redis start karna aur `redis-cli` mein `PING` ka `PONG` response dekhna. Uske baad section 10 ke experiments aur section 8 ki queue commands try karna.

### Official Redis docs

- [Data types](https://redis.io/docs/latest/develop/data-types/) aur [persistence](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/)
- [SET aur expiry options](https://redis.io/docs/latest/commands/set/), [TTL ke return values](https://redis.io/docs/latest/commands/ttl/) aur [EXPIRE](https://redis.io/docs/latest/commands/expire/)
- [INCR aur rate limiting patterns](https://redis.io/docs/latest/commands/incr/) aur [Redis Lists](https://redis.io/docs/latest/develop/data-types/lists/)
