# 01 · Introduction to Redis

**Agar 1 lakh log ek hi sawaal poochhein, toh kya backend ko 1 lakh baar database se jawaab lena chahiye?**

Pehle dekhenge ki Redis se database par repeated reads ka load kaise kam hota hai. Phir samjhenge ki Redis login sessions, OTP, rate limits aur background jobs mein alag-alag kaam kaise karta hai.

## 1. Kirana store ki kahaani

Socho tum ek dukaan chala rahe ho. Saare products ke latest prices peeche rakhe register mein likhe hain. Ek customer poochhta hai, **“Bhaiya, chai kitne ki hai?”**

1. Tum register kholte ho, chai dhoondhte ho aur kehte ho, “₹20.”
2. Agla customer bhi yahi poochhta hai. Phir se register kholna padta hai.
3. Ab tum counter ke paas ek erasable board par **Chai ₹20** likh dete ho.
4. Ab jab bhi koi poochhta hai, tum board dekhkar turant bata dete ho. Agar koi aisi cheez poochhe jo board par nahi hai, toh register ab bhi kaam aayega.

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

| Dukaan mein | Backend mein | Kaam |
| --- | --- | --- |
| Customer | User ya client app | Sawaal poochhta hai |
| Dukaandaar | Backend, jaise Node.js server | Decide karta hai ki data kahaan se lena hai |
| Register | Primary database, jaise PostgreSQL ya MongoDB | Product ka official price rakhta hai |
| Board | Redis cache | Baar-baar maange jaane wale data ki copy rakhta hai |
| Board se price mitaana | Cache invalidation | Purani copy hataata hai taaki agli read fresh ho |

**Hot data** woh data hai jo chhote se time mein baar-baar maanga jaata hai. Lunch time par popular restaurant ka menu hot ho sakta hai. Usi restaurant ka do saal puraana invoice shayad hi koi khole. Board ki jagah limited hai, isliye us par kya rakhna hai ye usage dekhkar decide karte hain.

## 2. Redis kya hai aur fast kyun hai?

Redis ek **in-memory data store** hai. Iska matlab hai ki normal operations ke liye Redis apna working data RAM mein rakhta hai. Application ek key bhejti hai aur Redis us key ki value dhoondh kar deta hai. Simple string ke alawa Redis lists, hashes aur sets jaise data structures bhi samajhta hai.

```mermaid
flowchart LR
    U["User"] <-->|"HTTP request aur response"| A["Backend application"]
    A <-->|"Network round trip"| R[("Redis · RAM")]
    A <-->|"Network round trip"| D[("PostgreSQL ya MongoDB")]
    D --- T["Menu ka source of truth"]
```

### RAM fast hai, phir bhi response mein time kyun lagta hai?

Maan lo backend aur Redis alag machines par hain. Backend ko command bhejni hai, Redis ko command process karni hai aur result network se waapas aana hai. Is poore aane-jaane ko **round trip** kehte hain. Request aur response mein lagne wali delay ko **latency** kehte hain.

- Simple key lookup mein kaam kam hota hai. Agar pehle menu banane ke liye multiple tables se data jodna padta tha, toh ready menu ki copy milne se woh kaam bach gaya.
- PostgreSQL aur MongoDB bhi frequently used data RAM mein rakh sakte hain. Har DB read mein disk access hona zaroori nahi hai.
- Door ke Redis server, bahut bade response ya bahut saari alag-alag calls se latency badh sakti hai. Cache miss par Redis aur DB dono ka time lag sakta hai.

### RAM ka data restart ke baad kya hota hai?

**Persistence** ka matlab hai data ko disk par bhi save karna taaki restart ke baad recover kiya ja sake. Redis mein configuration ke hisaab se ye options milte hain.

| Option | Easy meaning | Kya dhyaan rakhein |
| --- | --- | --- |
| RDB snapshot | Ek waqt par data ki photo save karna | Last snapshot ke baad ke changes chhoot sakte hain |
| AOF, Append Only File | Data badalne wali commands ka log rakhna | Recovery mein log replay hota hai. Recent writes ki safety disk sync settings par depend karti hai |
| Dono ya koi bhi nahi | Workload ke hisaab se choose karna | Dobara ban sakne wale cache aur pending jobs ki needs alag hain |

**Source of truth** ka matlab hai ki do jagah alag values milne par kis record ko final maanoge. Agar register mein ₹25 aur board par ₹20 hai, toh is design mein register ka ₹25 final hai. Redis restart hone par menu DB se dobara ban sakta hai. Agar sessions sirf Redis mein the aur recover nahi hue, toh users ko dobara login karna pad sakta hai.

> Databases ke features overlap karte hain. Redis ko primary store ki tarah bhi use kar sakte hain. Menu ke example mein final price primary DB se aata hai aur Redis uski copy rakhta hai.

## 3. Key-value kaise sochna hai?

**Key** ek unique naam hai. **Value** us naam par rakha data hai. Jaise phone mein contact ke naam se number dhoondhte ho, waise hi backend ko exact key pata ho toh seedha uski value maang sakta hai.

| Example key | Example value | Meaning |
| --- | --- | --- |
| `product:all` | `[{"id":1},{"id":2}]` | Chhoti product list ki JSON string |
| `menu:42` | `[{"item":"chai","price":20}]` | Restaurant 42 ka menu |
| `session:abc123` | `{"userId":4,"role":"user"}` | Demo session ka data |
| `otp:login:challenge7` | `<verifier>` | Ek login challenge ka verification data |
| `rate:otp:user:4` | `6` | Current window mein 6 requests |
| `views:video:17` | `1201` | Video 17 ka shared view count |
| `queue:email` | `job-101`, `job-102` | Pending jobs ki Redis List |

`menu:42` mein `menu` data ka type samjhata hai aur `42` restaurant ki ID hai. Colon sirf naming convention hai. Redis isse automatically folder nahi banata. Agar Delhi aur Mumbai mein same restaurant ka price alag hai, toh `menu:42:delhi` aur `menu:42:mumbai` jaisi alag keys chahiye. **Jis input se response badalta hai, use cache key banate waqt dhyaan mein rakho.**

### Kaunsi value ke liye kaunsa data structure?

| Structure | Kab use karein | Common commands |
| --- | --- | --- |
| String | Price, counter ya poora JSON text | `SET`, `GET`, `INCR` |
| Hash | Ek record ke fields alag se padhne ya badalne hain | `HSET`, `HGET` |
| List | Items ko order mein rakhna hai | `RPUSH`, `LPOP` |
| Set | Unique members chahiye, jaise ek post ko like karne wale user IDs | `SADD`, `SISMEMBER` |
| Sorted Set | Har member ka score hai, jaise leaderboard | `ZADD`, `ZRANGE` |

`SET` se JSON save karoge toh Redis use string ki tarah rakhega. Node.js mein likhte waqt `JSON.stringify(menu)` aur padhte waqt `JSON.parse(value)` use kar sakte ho. Missing key ke liye pehle `null` check karo.

## 4. TTL · Time To Live

TTL batata hai ki key ki expiry tak kitna time bacha hai. Maan lo OTP ki validity **3 minutes = 180 seconds** hai.

```mermaid
flowchart LR
    A["0 sec · OTP issue hua"] --> B["90 sec · 90 sec baaki"]
    B --> C["180 sec · Expired"]
    C --> D["GET par nil · Naya OTP chahiye"]
```

90 seconds par request aayi toh code abhi verify ho sakta hai. Sirf `GET` karne se timer reset nahi hota. 180 seconds poore hone par Redis expired key ko missing maanta hai. Memory ki actual safai thodi der baad bhi ho sakti hai.

### Redis CLI mein chhota experiment

Docker setup ke baad `redis-cli` mein ye commands ek-ek karke chalaana. Practice ke liye 3 minutes ko 10 seconds kar diya hai.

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

**Expiry aur eviction mein farq** samjho. Expiry mein time khatam hua. Eviction mein Redis ne configured memory limit aur policy ke hisaab se jagah banaane ke liye key hata di. Isliye 5-minute TTL ka matlab ye guarantee nahi hai ki key poore 5 minutes milegi.

## 5. Caching · Same menu baar-baar kyun banaana?

Swiggy ya Zomato jaisi food delivery app imagine karo. Restaurant 42 ka menu dekhne ke liye bahut saare users ek saath app kholte hain. Har request par backend restaurant, items aur prices dobara fetch kare toh DB par **read pressure** badhega. Matlab DB ko same data padhne ke liye baar-baar kaam karna pad raha hai.

### Cache miss aur cache hit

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

Is pattern ko **cache-aside** kehte hain. Backend cache check karta hai aur zaroorat padne par DB se data laakar cache bharta hai.

- **Miss** ka matlab Redis mein usable copy nahi mili. Ho sakta hai pehli request ho, TTL khatam ho gaya ho ya key delete hui ho.
- **Hit** ka matlab copy mil gayi. Is menu read ke liye DB ko call karna bach gaya.
- **Shared cache** ka fayda tab dikhta hai jab pehli request Server A par aur doosri Server B par jaati hai. Dono same Redis key padh sakte hain.

```mermaid
flowchart LR
    U1["User 1"] --> A["Node server A"]
    U2["Users 2 se 100000"] --> B["Node server B"]
    A <-->|"Pehli baar cache bharo"| R[("Shared Redis · menu:42")]
    B <-->|"Same key par hit"| R
    A -->|"Miss par read"| D[("Menu DB")]
    D -->|"Fresh menu"| A
```

**Numbers se samjho** — 1,00,000 menu requests mein agar 95,000 hits aur 5,000 misses hain, toh hit rate = 95,000 ÷ 1,00,000 × 100 = **95%**. Maan lo har miss par ek DB read hoti hai. Tab menu ki 1,00,000 reads ki jagah sirf 5,000 DB reads hongi. Isse poori app 95% faster hone ka conclusion nahi nikalta.

### Jab chai ₹20 se ₹25 ho jaaye

```mermaid
flowchart TD
    A["Owner ne price ₹25 kiya"] --> B["Primary DB mein update"]
    B -->|"Save successful"| C["Backend · DEL menu:42"]
    C --> D["Agli menu request · cache miss"]
    D --> E["Backend DB se ₹25 padhta hai"]
    E --> F["Redis mein fresh menu save karo"]
    F --> G["Customer ko ₹25 dikhao"]
```

Purani ₹20 wali copy ko **stale data** kehte hain. DB update ke baad cache hataana **invalidation** hai. Agar sirf 5-minute TTL lagaya aur price 1 minute baad badla, toh lagbhag 4 minutes tak purana price dikh sakta hai. Checkout par final price authoritative data se verify karo.

**Do practical problems**

- Agar Redis unavailable hai toh menu ke liye backend short timeout ke baad DB se read kar sakta hai. DB kitna extra load sambhaal sakta hai, iska bhi dhyaan rakho.
- Agar popular menu expire hote hi 1,000 requests ek saath aayi, toh pehli request ke cache bharne se pehle baaki requests bhi miss kar sakti hain. Ise **cache stampede** kehte hain. Ek approach hai ki same key ki ek request fresh data laaye aur baaki us result ka wait karein.

## 6. Session store · Server badla, login ka kya hoga?

Login ke baad backend ko agli request par pehchaanna hai ki user kaun hai. Agar login Server A par hua aur session sirf uski local RAM mein hai, toh Server B ko agli request par woh session nahi milega.

```mermaid
sequenceDiagram
    participant U as Browser
    participant A as Server A
    participant R as Shared Redis
    participant B as Server B
    U->>A: Login
    A->>A: Credentials verify karo
    A->>R: Session data save karo, TTL 30 min
    A-->>U: Cookie mein session ID
    U->>B: Profile request aur cookie
    B->>R: Session ID se lookup
    alt Valid session
        R-->>B: userId 4
        B-->>U: Profile
    else Missing ya expired
        R-->>B: nil
        B-->>U: Dobara login karo
    end
```

- Browser ke paas session ID hai. Server us ID se Redis mein session data dhoondhta hai. `abc123` sirf notes ka example hai.
- Logout par backend `DEL session:abc123` kar sakta hai. Ab Server A aur B dono ko woh session missing milega.
- **Fixed expiry** mein login ke 30 minutes baad session khatam hota hai. **Sliding expiry** mein backend valid activity par timer ko phir se 30 minutes kar sakta hai.
- Valid session ka matlab user abhi screen par active hai, ye zaroori nahi. Online status ke liye last activity ka time alag track kar sakte hain.

## 7. OTP store · Teen minute baad code invalid

Login ke liye aaya OTP thodi der tak hi kaam karna chahiye. Redis mein ek challenge ki key par verifier aur 180 seconds ki expiry ek saath set kar sakte hain. Verifier woh data hai jisse backend submitted code check karta hai.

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

## 8. Rate limiting · Ek user kitni requests kar sakta hai?

Example policy maan lo. Ek user ko pehli request se shuru hone wale **10 minutes mein maximum 5 OTP requests** allowed hain. Har server ko same count dekhna hai.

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

**Shared counters ka doosra use** — `INCR views:video:17` se sabhi servers ek hi view count badha sakte hain. Views count karna aur request rokna alag kaam hain. Rate limiter mein counter ke saath limit aur time window ka rule bhi hai. Ek user ka sirf ek like count karna ho toh unique user IDs ka Set useful hai.

## 9. Background job queue · Order ke baad email kaun bhejega?

Socho order DB mein successfully save ho gaya. Confirmation email bhejne mein 4 seconds lagte hain. Agar backend email complete hone ka wait kare toh user ko order confirmation bhi late milega. Email ka kaam queue mein daal kar worker ko diya ja sakta hai.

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

```redis
RPUSH demo:queue:email job-101
RPUSH demo:queue:email job-102
LPOP demo:queue:email
LPOP demo:queue:email
```

Khaali list se start karoge toh pehla `LPOP` reply `job-101` aur doosra `job-102` hoga. `RPUSH` right side par add karta hai aur `LPOP` left side se nikaalta hai. Ye **FIFO**, yaani First In, First Out hai. Do workers parallel chalein toh job 102 pehle finish bhi ho sakti hai.

**Agar worker crash ho gaya?** `LPOP` job ko list se hata deta hai. Email bhejne se pehle crash hua toh job kho sakti hai. Important jobs ke liye aisa queue system chahiye jo pending kaam track kare, success par acknowledgement le aur failure par retry kare. Retry mein same email do baar na jaaye, isliye job ID se duplicate processing bhi handle karo.

## 10. Redis kab use karna chahiye?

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

KeyDB, DragonflyDB aur Valkey Redis ke alternatives ke taur par discuss hue. Upstash ko hosted service ke angle se samjho, jahan server manage karne ka kaafi kaam provider karta hai. Kisi project mein switch karne se pehle required commands aur client compatibility check karna.

## 11. Quick revision

| Use case | Redis mein kya rakha? | Kab hataana hai? |
| --- | --- | --- |
| Cache | Menu ki copy | Menu update ya TTL par |
| Session | Session ID se user ka mapping | Logout ya expiry par |
| OTP | Challenge ka verifier | Success, attempts limit ya expiry par |
| Rate limit | Request counter | Window khatam hone par |
| Job queue | Pending kaam | Reliable queue mein success confirm hone par pending state hatao |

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

**Agla topic** — Docker se Redis start karna, `redis-cli` connect karna aur `PING` ka `PONG` response dekhna. Phir section 4 ka TTL experiment aur section 9 ka FIFO example try karna.

### Official Redis docs

- [Data types](https://redis.io/docs/latest/develop/data-types/) aur [persistence](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/)
- [SET aur expiry options](https://redis.io/docs/latest/commands/set/), [TTL ke return values](https://redis.io/docs/latest/commands/ttl/) aur [EXPIRE](https://redis.io/docs/latest/commands/expire/)
- [INCR aur rate limiting patterns](https://redis.io/docs/latest/commands/incr/) aur [Redis Lists](https://redis.io/docs/latest/develop/data-types/lists/)
