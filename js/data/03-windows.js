/* ЧАСТЬ 4 — Windows */
window.COURSE.push({
  num: 4, id: 'windows', icon: '🪟',
  title: 'Windows изнутри',
  desc: 'Windows правит корпоративным миром: рабочие станции, серверы, домены. Большинство реальных атак идут именно по Windows-инфраструктуре. Разбираем внутренности, PowerShell, аутентификацию и privesc.',
  modules: [
    {
      id: 'win-internals',
      title: 'Внутренности Windows и PowerShell',
      icon: '⚙️', level: 2, hours: 5,
      summary: 'Реестр, процессы, службы, SID и токены доступа, а также PowerShell — язык, на котором сегодня ведётся и администрирование, и атака Windows.',
      tags: ['windows', 'powershell', 'реестр', 'процессы'],
      objectives: [
        'Ориентироваться в реестре, службах и процессах Windows',
        'Понимать модель безопасности: SID, токены доступа, UAC, целостность',
        'Уверенно пользоваться PowerShell для разведки и администрирования',
        'Знать ключевые места, куда смотрят и атакующий, и защитник'
      ],
      lessons: [
        {
          title: 'Реестр, службы, процессы',
          time: '13 мин',
          html: `
<p class="lead">Windows устроен иначе, чем Linux. Вместо «всё есть файл» — реестр как централизованная база настроек, службы как фоновые демоны и своя модель процессов. Понимание этого — основа и атаки, и защиты.</p>

<h3>Реестр — сердце конфигурации</h3>
<p>Реестр (Registry) — иерархическая база всех настроек ОС и приложений. Делится на «кусты» (hives):</p>
<div class="table-wrap"><table>
<thead><tr><th>Куст</th><th>Что хранит</th></tr></thead>
<tbody>
<tr><td><strong>HKLM</strong> (HKEY_LOCAL_MACHINE)</td><td>Настройки всей машины</td></tr>
<tr><td><strong>HKCU</strong> (HKEY_CURRENT_USER)</td><td>Настройки текущего пользователя</td></tr>
<tr><td><strong>HKCR / HKU / HKCC</strong></td><td>Ассоциации файлов, все пользователи, текущий профиль</td></tr>
</tbody></table></div>
<p>Для безопасника критичны ключи автозапуска (persistence атакующего живёт тут):</p>
<pre><code>HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run
HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run
# посмотреть автозапуск через PowerShell
Get-ItemProperty "HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run"</code></pre>

<h3>Службы (Services)</h3>
<p>Аналог демонов Linux — фоновые процессы, запускаемые системой. Важно, <em>под каким аккаунтом</em> работает служба (часто SYSTEM — максимальные права) и <em>можно ли подменить её исполняемый файл</em> (частый вектор privesc).</p>
<pre><code>Get-Service | Where-Object {$_.Status -eq "Running"}
# службы и пути к их бинарям
Get-CimInstance win32_service | Select Name, StartName, PathName
sc.exe qc &lt;имя_службы&gt;   # детали конкретной службы</code></pre>

<h3>Процессы и целостность</h3>
<pre><code>Get-Process
tasklist /v          # процессы с владельцами
# кто запустил процесс, под каким пользователем
Get-Process -IncludeUserName</code></pre>

<div class="tip"><p>Ключевые системные процессы, которые надо узнавать в лицо: <code>lsass.exe</code> (хранит учётки в памяти — цель mimikatz), <code>winlogon.exe</code>, <code>services.exe</code>, <code>svchost.exe</code>. Аномалии вокруг них — красный флаг для Blue Team.</p></div>`
        },
        {
          title: 'Модель безопасности: SID, токены, UAC',
          time: '12 мин',
          html: `
<p class="lead">Windows решает «кто ты и что тебе можно» через SID и токены доступа. Понимание этой механики объясняет и как работают атаки на аутентификацию, и что такое «запуск от администратора».</p>

<h3>SID — идентификатор безопасности</h3>
<p>Каждый пользователь, группа и компьютер имеют SID (Security Identifier) вида <code>S-1-5-21-...-1001</code>. Именно SID, а не имя, использует система для проверки прав. Некоторые SID универсальны:</p>
<ul>
<li><code>S-1-5-18</code> — SYSTEM (максимальные права ОС)</li>
<li><code>S-1-5-32-544</code> — группа Administrators</li>
<li>RID <strong>500</strong> — встроенный Administrator</li>
</ul>

<h3>Токены доступа</h3>
<p>При входе пользователь получает <strong>токен</strong> — «паспорт», где записаны его SID, группы и привилегии. Каждый процесс носит копию токена. Кража или подмена токена = работа от чужого имени (token impersonation — популярный приём на пост-эксплуатации).</p>

<h3>Привилегии (privileges)</h3>
<p>Отдельные мощные права в токене. Некоторые практически = SYSTEM:</p>
<ul>
<li><code>SeImpersonatePrivilege</code> — имперсонация токена (векторы Potato-атак)</li>
<li><code>SeDebugPrivilege</code> — отладка чужих процессов (дамп памяти lsass)</li>
<li><code>SeBackupPrivilege</code> — чтение любых файлов в обход прав</li>
</ul>
<pre><code>whoami /priv    # мои привилегии — первое при privesc на Windows
whoami /groups  # мои группы и их SID</code></pre>

<h3>Уровни целостности и UAC</h3>
<p>Windows присваивает процессам <strong>уровень целостности</strong> (Low/Medium/High/System). UAC (User Account Control) — тот самый запрос «разрешить приложению внести изменения». Даже член группы админов работает с <em>обычным</em> токеном, пока не поднимет права (elevate). Обход UAC (UAC bypass) — отдельный класс приёмов.</p>

<div class="note"><p>Отсюда важное различие: «пользователь в группе администраторов» ≠ «процесс работает с правами администратора». Между ними стоит UAC. Многие privesc на Windows — это именно переход из Medium в High integrity.</p></div>`
        },
        {
          title: 'PowerShell для атаки и защиты',
          time: '14 мин',
          html: `
<p class="lead">PowerShell — не «cmd на стероидах», а полноценный объектный язык и главный инструмент современного Windows. Им и администрируют, и атакуют, и расследуют.</p>

<h3>Философия: объекты, не текст</h3>
<p>В отличие от bash, где всё — текст, PowerShell передаёт по конвейеру <strong>объекты</strong>. Можно обращаться к их свойствам напрямую:</p>
<pre><code># процессы, жрущие больше 100 МБ, по убыванию
Get-Process | Where-Object {$_.WS -gt 100MB} | Sort-Object WS -Descending

# только имя и id
Get-Process | Select-Object Name, Id

# экспорт в CSV
Get-Service | Export-Csv services.csv</code></pre>

<h3>Командлеты (Verb-Noun)</h3>
<p>Команды именуются как Глагол-Существительное — предсказуемо и логично:</p>
<pre><code>Get-Help Get-Process          # справка
Get-Command *service*         # найти командлеты
Get-Member                    # какие свойства/методы у объекта
Get-Process | Get-Member</code></pre>

<h3>Разведка хоста одной консолью</h3>
<pre><code>whoami /all                              # всё о текущем токене
Get-LocalUser                            # локальные пользователи
Get-LocalGroupMember Administrators      # кто в админах
Get-NetIPConfiguration                   # сеть
Get-NetTCPConnection -State Listen       # слушающие порты
Get-CimInstance win32_service | ? {$_.StartName -eq "LocalSystem"}  # службы от SYSTEM</code></pre>

<h3>Почему PowerShell любят атакующие</h3>
<ul>
<li>Установлен везде, «легитимный» (living off the land)</li>
<li>Умеет качать и исполнять код в памяти, не касаясь диска</li>
<li>Доступ к .NET и Windows API напрямую</li>
</ul>
<div class="warn"><p>Именно поэтому Blue Team включает <strong>логирование PowerShell</strong>: Script Block Logging, Module Logging, Transcription, а также AMSI (Antimalware Scan Interface). Атакующие, в свою очередь, ищут обходы AMSI. Это вечная гонка, и знать обе стороны обязательно.</p></div>

<div class="lab">
<div class="lab-title">Разведай свою Windows-машину</div>
<ol>
<li>На Windows-VM (или своей рабочей ОС) открой PowerShell.</li>
<li>Собери: пользователей, членов группы Administrators, свои привилегии (<code>whoami /priv</code>), слушающие порты, автозапуск из реестра.</li>
<li>Найди все службы, работающие от LocalSystem, и их пути к бинарям.</li>
<li>Подумай как атакующий: что из собранного могло бы стать вектором privesc?</li>
</ol>
</div>`
        }
      ],
      labs: [
        {
          title: 'PowerShell-скрипт разведки',
          html: `<p>Напиши небольшой скрипт <code>recon.ps1</code>, который одним запуском собирает и красиво выводит: имя хоста, текущего пользователя и его привилегии, список локальных админов, сетевые интерфейсы, слушающие порты и ключи автозапуска. Это твой первый шаг к автоматизации — и понимание того, что именно собирают инструменты вроде WinPEAS.</p>`
        }
      ],
      resources: [
        { name: 'Microsoft PowerShell Docs', note: 'официальная документация, лучшая по языку', url: 'https://learn.microsoft.com/powershell/' },
        { name: 'Sysinternals Suite', note: 'Process Explorer, Autoruns, Procmon — must-have для анализа Windows', url: 'https://learn.microsoft.com/sysinternals/' }
      ],
      quiz: [
        { q: 'Какой процесс Windows хранит учётные данные в памяти и является целью mimikatz?', opts: ['winlogon.exe', 'lsass.exe', 'svchost.exe', 'explorer.exe'], a: 1, e: 'lsass.exe (Local Security Authority Subsystem) хранит хеши и токены в памяти. Его дамп через mimikatz даёт учётки — поэтому его защита критична.' },
        { q: 'Чем отличается PowerShell-конвейер от bash?', opts: ['Ничем', 'PowerShell передаёт объекты, а не текст', 'PowerShell работает только на серверах', 'В PowerShell нет пайпов'], a: 1, e: 'PowerShell передаёт по конвейеру объекты со свойствами и методами, а не строки текста, что делает обработку данных мощнее и надёжнее.' },
        { q: 'Что означает наличие SeImpersonatePrivilege в токене?', opts: ['Право менять пароль', 'Возможность имперсонации токена — потенциальный путь к SYSTEM', 'Доступ к реестру', 'Право перезагрузки'], a: 1, e: 'SeImpersonatePrivilege позволяет действовать от имени другого токена. В связке с Potato-атаками часто ведёт к повышению до SYSTEM.' },
        { q: 'Почему член группы Administrators не всегда работает с полными правами?', opts: ['Из-за антивируса', 'Из-за UAC: по умолчанию используется обычный токен, пока права не подняты', 'Так работает только на серверах', 'Это ошибка настройки'], a: 1, e: 'UAC даёт даже админу обычный (Medium integrity) токен, пока действие не будет явно поднято. Переход в High integrity — частая цель privesc.' }
      ]
    },

    {
      id: 'win-auth-privesc',
      title: 'Аутентификация Windows и повышение привилегий',
      icon: '🎫', level: 3, hours: 5,
      summary: 'NTLM и Kerberos, хеши и Pass-the-Hash, где живут секреты, и векторы локального повышения привилегий. Мост к большому модулю Active Directory.',
      tags: ['ntlm', 'kerberos', 'pass-the-hash', 'privesc'],
      objectives: [
        'Понимать, как работают NTLM и Kerberos на базовом уровне',
        'Объяснять атаки Pass-the-Hash и почему хеш = пароль',
        'Знать основные векторы локального privesc на Windows',
        'Понимать, где Windows хранит секреты и как их защищают'
      ],
      lessons: [
        {
          title: 'NTLM, Kerberos и хеши',
          time: '14 мин',
          html: `
<p class="lead">Windows редко передаёт пароль напрямую. Вместо этого работают протоколы NTLM и Kerberos, оперирующие хешами и билетами. Понимание этого — фундамент атак на аутентификацию и всего модуля Active Directory.</p>

<h3>NTLM — challenge-response</h3>
<p>Классическая схема, всё ещё широко используется:</p>
<ol>
<li>Клиент говорит серверу «хочу войти как alice».</li>
<li>Сервер шлёт случайный <strong>challenge</strong>.</li>
<li>Клиент шифрует challenge своим <strong>NT-хешем</strong> пароля и отправляет ответ.</li>
<li>Сервер (или контроллер домена) проверяет ответ.</li>
</ol>
<p>Ключевой момент: пароль по сети не идёт — идёт результат на основе <strong>NT-хеша</strong>. А значит, для аутентификации достаточно самого хеша, даже не зная пароль. Отсюда — Pass-the-Hash.</p>

<h3>NT-хеш</h3>
<p>NT-хеш — это просто MD4 от пароля в UTF-16. Он <em>не солится</em>, поэтому одинаковые пароли дают одинаковые хеши. Это делает возможными rainbow tables и облегчает офлайн-подбор. Хеши лежат в базе SAM (локально) и в NTDS.dit (на контроллере домена).</p>

<h3>Kerberos — билеты вместо паролей</h3>
<p>В домене основной протокол — Kerberos. Упрощённо:</p>
<ol>
<li>Клиент запрашивает у KDC (контроллера) <strong>TGT</strong> (Ticket Granting Ticket), доказывая знание пароля.</li>
<li>С TGT клиент просит <strong>service ticket (TGS)</strong> для конкретной службы.</li>
<li>Предъявляет TGS службе — и получает доступ.</li>
</ol>
<p>Эта схема с билетами порождает целый класс атак (Kerberoasting, AS-REP Roasting, Golden/Silver Ticket) — их подробно разберём в модуле Active Directory. Пока важно уловить идею: <strong>билет = доказательство, и если его украсть или подделать — можно ходить под чужим именем</strong>.</p>

<div class="tip"><p>NTLM считается устаревшим и его стараются отключать, но он живуч ради совместимости и остаётся любимым вектором атак (NTLM relay, Pass-the-Hash). Kerberos безопаснее, но сложнее, и у него свои специфические атаки.</p></div>`
        },
        {
          title: 'Pass-the-Hash и кража учёток',
          time: '12 мин',
          html: `
<p class="lead">Раз для аутентификации по NTLM достаточно хеша, зачем ломать пароль? Можно аутентифицироваться прямо хешем. Это Pass-the-Hash — одна из самых мощных техник в Windows-сетях.</p>

<h3>Идея Pass-the-Hash (PtH)</h3>
<p>Ты добыл NT-хеш пользователя (например, локального админа). Ты не знаешь его пароль, но можешь предъявить хеш службе, которая ждёт NTLM-аутентификацию, и войти. Если этот админ есть на других машинах с тем же паролем — ты входишь и туда. Так атака расползается по сети (lateral movement).</p>
<pre><code># пример с impacket (концептуально, в своей лаборатории)
psexec.py -hashes :&lt;NThash&gt; administrator@10.10.10.5
# или crackmapexec для проверки хеша по подсети
nxc smb 10.10.10.0/24 -u administrator -H &lt;NThash&gt;</code></pre>

<h3>Откуда берут хеши и учётки</h3>
<ul>
<li><strong>SAM + SYSTEM</strong> — локальная база хешей (нужны права SYSTEM/админа)</li>
<li><strong>LSASS</strong> — процесс в памяти держит хеши и иногда пароли в открытом виде; дамп через mimikatz/comsvcs</li>
<li><strong>NTDS.dit</strong> — база всего домена на контроллере (главный трофей)</li>
<li><strong>DPAPI, кеш доменных учёток, LSA secrets</strong> — вторичные хранилища секретов</li>
</ul>

<div class="danger"><p>mimikatz и дамп LSASS — «ядерное оружие» пост-эксплуатации и первое, что ловят EDR. Использовать только в своей лаборатории или в рамках разрешённого пентеста. На чужой системе это уголовная статья.</p></div>

<h3>Как защищаются</h3>
<ul>
<li><strong>Credential Guard</strong> — изолирует секреты LSASS в виртуализированной среде</li>
<li><strong>LAPS</strong> — уникальный пароль локального админа на каждой машине (убивает PtH-распространение)</li>
<li><strong>Ограничение прав</strong>, отказ от NTLM, tiering администраторов</li>
<li><strong>EDR</strong> — детект дампа LSASS и аномального доступа к нему</li>
</ul>
<div class="note"><p>Мораль для защитника: одинаковый пароль локального админа на всех рабочих станциях = одна взломанная машина роняет всю сеть. LAPS решает именно это.</p></div>`
        },
        {
          title: 'Локальное повышение привилегий на Windows',
          time: '13 мин',
          html: `
<p class="lead">Ты — обычный пользователь на Windows-хосте. Цель — стать local admin или SYSTEM. Векторы отличаются от Linux, но логика та же: ищем ошибки конфигурации.</p>

<h3>Главные векторы</h3>
<div class="table-wrap"><table>
<thead><tr><th>Вектор</th><th>Суть</th></tr></thead>
<tbody>
<tr><td><strong>Unquoted Service Path</strong></td><td>Путь службы с пробелами без кавычек → можно подсунуть свой .exe</td></tr>
<tr><td><strong>Weak Service Permissions</strong></td><td>Можешь изменить конфиг службы (её бинарь) → запустишь свой код от SYSTEM</td></tr>
<tr><td><strong>Writable Service Binary</strong></td><td>Можешь перезаписать сам .exe службы</td></tr>
<tr><td><strong>AlwaysInstallElevated</strong></td><td>Политика ставить MSI от SYSTEM → свой пакет = SYSTEM</td></tr>
<tr><td><strong>Token privileges</strong></td><td>SeImpersonate → Potato-атаки до SYSTEM</td></tr>
<tr><td><strong>Хранимые учётки</strong></td><td>Пароли в реестре, скриптах, автологине, GPP</td></tr>
<tr><td><strong>DLL Hijacking</strong></td><td>Программа грузит DLL из доступного тебе каталога</td></tr>
</tbody></table></div>

<h3>Пример: Unquoted Service Path</h3>
<p>Служба настроена с путём <code>C:\\Program Files\\My App\\service.exe</code> <em>без кавычек</em>. Windows при запуске пробует по очереди: <code>C:\\Program.exe</code>, <code>C:\\Program Files\\My.exe</code> и т.д. Если ты можешь записать <code>C:\\Program Files\\My.exe</code>, служба запустит <em>его</em> — от имени своей учётки (часто SYSTEM).</p>

<h3>Автоматизация разведки</h3>
<ul>
<li><strong>WinPEAS</strong> — аналог LinPEAS для Windows, собирает все зацепки</li>
<li><strong>PowerUp / PrivescCheck</strong> — PowerShell-скрипты проверки privesc</li>
<li><strong>Seatbelt</strong> — сбор данных о хосте на C#</li>
</ul>
<pre><code># типичный запуск в разрешённой лаборатории
.\\winPEASx64.exe
# или PowerUp
powershell -ep bypass -c "Import-Module .\\PowerUp.ps1; Invoke-AllChecks"</code></pre>

<div class="lab">
<div class="lab-title">Windows privesc на практике</div>
<p>На TryHackMe пройди комнату «Windows PrivEsc» или возьми лёгкий Windows-бокс на HTB. Цель:</p>
<ol>
<li>Получи доступ обычным пользователем.</li>
<li>Запусти WinPEAS/PowerUp, разбери находки.</li>
<li>Проэксплуатируй хотя бы один вектор (служба/токен/учётки) до admin или SYSTEM.</li>
<li>Задокументируй цепочку.</li>
</ol>
</div>`
        }
      ],
      labs: [
        {
          title: 'Мост в Active Directory',
          html: `<p>Подготовься к большому модулю AD. Ответь письменно, опираясь на этот модуль:</p>
          <ol>
            <li>Почему кража NT-хеша так же опасна, как кража пароля?</li>
            <li>Как LAPS ломает распространение Pass-the-Hash по сети?</li>
            <li>Чем Kerberos-билет отличается от NTLM-ответа и почему это порождает разные атаки?</li>
          </ol>
          <p>Эти вопросы — фундамент, на который ляжет атака и защита доменной инфраструктуры.</p>`
        }
      ],
      resources: [
        { name: 'HackTricks — Windows Local Privesc', note: 'полный справочник векторов Windows privesc', url: 'https://book.hacktricks.xyz/windows-hardening/windows-local-privilege-escalation' },
        { name: 'PayloadsAllTheThings', note: 'коллекция приёмов и полезных нагрузок', url: 'https://github.com/swisskyrepo/PayloadsAllTheThings' },
        { name: 'Microsoft LAPS', note: 'официальное решение уникальных паролей локального админа', url: 'https://learn.microsoft.com/windows-server/identity/laps/laps-overview' }
      ],
      quiz: [
        { q: 'Почему возможна атака Pass-the-Hash?', opts: ['Пароли слабые', 'NTLM-аутентификация принимает сам хеш как доказательство, пароль не нужен', 'Windows не шифрует диск', 'Из-за ошибки в TLS'], a: 1, e: 'В NTLM для входа достаточно NT-хеша — он и есть доказательство. Зная хеш, можно аутентифицироваться, не восстанавливая пароль.' },
        { q: 'Что такое NT-хеш?', opts: ['SHA-256 от пароля с солью', 'MD4 от пароля в UTF-16, без соли', 'Kerberos-билет', 'Зашифрованный пароль в реестре'], a: 1, e: 'NT-хеш — несолёный MD4 от пароля. Отсутствие соли означает, что одинаковые пароли дают одинаковые хеши, облегчая подбор.' },
        { q: 'Как LAPS помогает против lateral movement?', opts: ['Шифрует трафик', 'Задаёт уникальный пароль локального админа на каждой машине', 'Отключает NTLM', 'Блокирует mimikatz'], a: 1, e: 'LAPS делает пароль локального админа уникальным на каждом хосте, поэтому один добытый хеш не открывает всю сеть.' },
        { q: 'В чём суть уязвимости Unquoted Service Path?', opts: ['Служба хранит пароль в пути', 'Путь с пробелами без кавычек позволяет подсунуть свой exe раньше настоящего', 'Служба работает по HTTP', 'Путь слишком длинный'], a: 1, e: 'Без кавычек Windows перебирает варианты пути. Если атакующий может записать exe в один из ранних вариантов, служба запустит его с правами своей учётки.' },
        { q: 'Какой файл — главный трофей при компрометации контроллера домена?', opts: ['SAM', 'NTDS.dit', 'hosts', 'boot.ini'], a: 1, e: 'NTDS.dit — база Active Directory со всеми хешами домена. Её получение означает полный контроль над доменом.' }
      ]
    }
  ]
});
