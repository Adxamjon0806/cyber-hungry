/* ЧАСТЬ 3 — Linux */
window.COURSE.push({
  num: 3, id: 'linux', icon: '🐧',
  title: 'Linux для безопасника',
  desc: 'Linux — родная среда хакера: на нём стоят серверы, которые ты будешь и атаковать, и защищать, и на нём же работают все инструменты. Осваиваем командную строку, права, процессы и повышение привилегий.',
  modules: [
    {
      id: 'linux-cli',
      title: 'Командная строка и файловая система',
      icon: '⌨️', level: 1, hours: 5,
      summary: 'Навигация, работа с файлами, потоки и пайпы, поиск, grep/awk/sed. База, без которой в терминале ты беспомощен.',
      tags: ['bash', 'cli', 'файлы', 'grep'],
      objectives: [
        'Уверенно перемещаться по файловой системе и управлять файлами',
        'Понимать структуру каталогов Linux (FHS)',
        'Использовать потоки, перенаправление и пайпы',
        'Искать и обрабатывать текст через grep, find, awk, sed'
      ],
      lessons: [
        {
          title: 'Навигация и файловая система',
          time: '13 мин',
          html: `
<p class="lead">В Linux всё есть файл — каталоги, устройства, даже процессы. Освоив навигацию, ты получаешь ключ ко всей системе.</p>

<h3>Дерево каталогов (FHS)</h3>
<div class="table-wrap"><table>
<thead><tr><th>Путь</th><th>Что внутри</th></tr></thead>
<tbody>
<tr><td><code>/</code></td><td>Корень всего</td></tr>
<tr><td><code>/etc</code></td><td>Конфиги системы (passwd, shadow, ssh)</td></tr>
<tr><td><code>/home</code></td><td>Домашние каталоги пользователей</td></tr>
<tr><td><code>/root</code></td><td>Дом суперпользователя</td></tr>
<tr><td><code>/var</code></td><td>Логи (<code>/var/log</code>), почта, веб</td></tr>
<tr><td><code>/tmp</code></td><td>Временные файлы (пишут все — важно для атак)</td></tr>
<tr><td><code>/bin /usr/bin</code></td><td>Исполняемые программы</td></tr>
<tr><td><code>/proc</code></td><td>Виртуальная ФС: процессы и ядро</td></tr>
</tbody></table></div>

<h3>Команды навигации</h3>
<pre><code>pwd                 # где я сейчас
ls -la              # список со скрытыми файлами и правами
cd /var/log         # перейти
cd ..               # на уровень выше
cd ~                # домой
tree -L 2           # дерево на 2 уровня вглубь</code></pre>

<h3>Работа с файлами</h3>
<pre><code>cat file.txt        # вывести целиком
less file.txt       # листать (q для выхода)
head -n 20 file     # первые 20 строк
tail -f /var/log/syslog  # следить за логом в реальном времени
cp src dst          # копировать
mv old new          # переместить/переименовать
rm -i file          # удалить (с подтверждением)
mkdir -p a/b/c      # создать вложенные каталоги
touch file          # создать пустой / обновить время</code></pre>

<div class="tip"><p>Для безопасника особенно важны <code>/etc/passwd</code> (список пользователей), <code>/etc/shadow</code> (хеши паролей, только root), <code>/var/log/auth.log</code> (кто входил), <code>~/.ssh/</code> (ключи), <code>~/.bash_history</code> (что набирали). Первое, что смотрят после проникновения.</p></div>

<h3>Помощь всегда под рукой</h3>
<pre><code>man ls              # мануал
ls --help           # краткая справка
tldr tar            # человеческие примеры (если установлен)
which nmap          # где лежит бинарь</code></pre>`
        },
        {
          title: 'Потоки, пайпы и перенаправление',
          time: '12 мин',
          html: `
<p class="lead">Философия Unix: маленькие программы, каждая делает одно дело, а вместе они соединяются в конвейер. Это делает командную строку невероятно мощной.</p>

<h3>Три стандартных потока</h3>
<ul>
<li><strong>stdin (0)</strong> — ввод</li>
<li><strong>stdout (1)</strong> — обычный вывод</li>
<li><strong>stderr (2)</strong> — вывод ошибок</li>
</ul>

<h3>Перенаправление</h3>
<pre><code>command > file      # stdout в файл (перезапись)
command >> file     # stdout в файл (дописать)
command 2> err.log  # ошибки в отдельный файл
command &> all.log  # и вывод, и ошибки вместе
command < input.txt # взять stdin из файла
command 2>/dev/null # выбросить ошибки в никуда</code></pre>

<h3>Пайпы — сердце командной строки</h3>
<p>Символ <code>|</code> отдаёт вывод одной команды на вход другой. Так строятся конвейеры:</p>
<pre><code># топ-10 IP по числу обращений в логе
cat access.log | awk '{print $1}' | sort | uniq -c | sort -rn | head

# сколько процессов запущено от nginx
ps aux | grep nginx | wc -l

# найти открытые порты и оставить только слушающие
ss -tulpn | grep LISTEN</code></pre>

<div class="note"><p>Этот приём <code>sort | uniq -c | sort -rn</code> («посчитать и отсортировать по частоте») — один из самых используемых в разборе логов. Запомни его как заклинание.</p></div>

<h3>Полезные фильтры в конвейере</h3>
<ul>
<li><code>cut -d: -f1 /etc/passwd</code> — вырезать первое поле (имена пользователей)</li>
<li><code>tr 'a-z' 'A-Z'</code> — заменить символы</li>
<li><code>tee file</code> — и на экран, и в файл одновременно</li>
<li><code>xargs</code> — превратить вывод в аргументы следующей команды</li>
</ul>

<pre><code># найти все .conf и поискать в них слово password
find /etc -name '*.conf' 2>/dev/null | xargs grep -i password 2>/dev/null</code></pre>`
        },
        {
          title: 'grep, find, awk, sed: обработка текста',
          time: '14 мин',
          html: `
<p class="lead">90% работы в терминале — это поиск и обработка текста: логи, конфиги, вывод инструментов. Эти четыре команды — твой швейцарский нож.</p>

<h3>grep — поиск по содержимому</h3>
<pre><code>grep "error" app.log            # строки со словом error
grep -i "error" app.log         # без учёта регистра
grep -r "password" /etc/        # рекурсивно по каталогу
grep -n "TODO" file             # с номерами строк
grep -v "debug" log             # инвертировать: всё, КРОМЕ debug
grep -E "192\\.168\\.[0-9]+\\.[0-9]+" file  # регулярка (IP)
grep -c "GET" access.log        # только счётчик совпадений</code></pre>

<h3>find — поиск файлов</h3>
<pre><code>find / -name "*.conf" 2>/dev/null        # по имени
find /home -type f -mtime -1             # изменённые за сутки
find / -perm -4000 2>/dev/null           # SUID-файлы (важно для privesc!)
find / -user root -writable 2>/dev/null  # доступные на запись root-файлы
find . -size +100M                       # крупные файлы</code></pre>
<div class="tip"><p><code>find / -perm -4000</code> — одна из первых команд после попадания на Linux-хост: ищет SUID-бинарники, через которые часто повышают привилегии. Запомни её.</p></div>

<h3>awk — обработка по колонкам</h3>
<pre><code># вывести 1-е и 3-е поля
awk '{print $1, $3}' file

# строки, где 3-е поле больше 100
awk '$3 > 100' data.txt

# сумма значений в колонке
awk '{sum += $1} END {print sum}' nums.txt

# поле с другим разделителем (двоеточие)
awk -F: '{print $1}' /etc/passwd</code></pre>

<h3>sed — потоковое редактирование</h3>
<pre><code>sed 's/old/new/g' file          # заменить все old на new
sed -n '10,20p' file            # напечатать строки 10-20
sed '/debug/d' log              # удалить строки со словом debug
sed -i 's/foo/bar/g' file       # правка файла на месте</code></pre>

<div class="lab">
<div class="lab-title">Разбор лога одним конвейером</div>
<p>Скачай любой пример access.log (или сгенерируй) и реши задачи одной строкой каждая:</p>
<ol>
<li>Топ-5 IP-адресов по числу запросов.</li>
<li>Сколько было запросов, вернувших код 404.</li>
<li>Все уникальные User-Agent.</li>
<li>Запросы за конкретный час.</li>
</ol>
<p>Подсказка: комбинируй <code>grep</code>, <code>awk</code>, <code>sort</code>, <code>uniq -c</code>. Этот навык напрямую применяется в SOC.</p>
</div>`
        }
      ],
      labs: [
        {
          title: 'Bash-разминка',
          html: `<p>Реши в терминале Kali без гугления решений целиком:</p>
          <ol>
            <li>Выведи всех пользователей системы с их shell (подсказка: <code>/etc/passwd</code>, <code>awk -F:</code>).</li>
            <li>Найди в системе все SUID-бинарники.</li>
            <li>Посчитай, сколько строк в <code>/etc/passwd</code>, у которых shell = <code>/bin/bash</code>.</li>
            <li>Следи за <code>/var/log/auth.log</code> в реальном времени и попробуй войти по SSH — увидишь запись.</li>
          </ol>`
        }
      ],
      resources: [
        { name: 'OverTheWire: Bandit', note: 'лучшая бесплатная игра для освоения Linux CLI', url: 'https://overthewire.org/wargames/bandit/' },
        { name: 'explainshell.com', note: 'разбирает любую команду по частям', url: 'https://explainshell.com/' }
      ],
      quiz: [
        { q: 'Где хранятся хеши паролей пользователей в Linux?', opts: ['/etc/passwd', '/etc/shadow', '/etc/hosts', '/var/log/auth.log'], a: 1, e: '/etc/passwd содержит список пользователей (читаем всем), а сами хеши — в /etc/shadow, доступном только root.' },
        { q: 'Что делает команда find / -perm -4000?', opts: ['Ищет файлы размером 4000 байт', 'Ищет SUID-бинарники', 'Меняет права на 4000', 'Ищет файлы пользователя 4000'], a: 1, e: 'Права 4000 — это SUID-бит. Такие бинарники запускаются с правами владельца и часто используются для повышения привилегий.' },
        { q: 'Что выведет: cat log | awk \'{print $1}\' | sort | uniq -c | sort -rn?', opts: ['Все строки лога', 'Первое поле каждой строки, сгруппированное и отсортированное по частоте', 'Уникальные строки', 'Последнее поле'], a: 1, e: 'Классический конвейер: берём первое поле, считаем повторы (uniq -c) и сортируем по убыванию частоты. Так находят топ IP в логах.' },
        { q: 'Как перенаправить только ошибки (stderr) в файл?', opts: ['command > file', 'command 2> file', 'command >> file', 'command | file'], a: 1, e: 'stderr — это поток 2. command 2> file направит туда только ошибки, оставив обычный вывод на экране.' }
      ]
    },

    {
      id: 'linux-admin-privesc',
      title: 'Права, пользователи и повышение привилегий',
      icon: '🔑', level: 2, hours: 5,
      summary: 'Модель прав rwx, владельцы, sudo, SUID/SGID, cron, а затем — как всё это превращается в векторы повышения привилегий до root. Ключевой навык пентеста Linux.',
      tags: ['права', 'sudo', 'suid', 'privesc'],
      objectives: [
        'Читать и менять права файлов (rwx, chmod, chown)',
        'Понимать sudo, группы и модель пользователей',
        'Объяснять, как SUID/SGID, cron и sudo дают повышение привилегий',
        'Проводить базовую разведку для privesc на Linux-хосте'
      ],
      lessons: [
        {
          title: 'Модель прав rwx',
          time: '12 мин',
          html: `
<p class="lead">Права доступа в Linux — простая, но фундаментальная система. Понимая её, ты и защищаешь файлы правильно, и находишь дыры в чужих настройках.</p>

<h3>Читаем вывод ls -l</h3>
<pre><code>-rwxr-xr--  1  alice  devs  4096  Jan 10  script.sh
│└┬┘└┬┘└┬┘    └─┬─┘  └┬─┘
│ │  │  │       │     └─ группа
│ │  │  │       └─ владелец
│ │  │  └─ права остальных (r--)
│ │  └─ права группы (r-x)
│ └─ права владельца (rwx)
└─ тип (- файл, d каталог, l ссылка)</code></pre>
<p>Три группы по три бита: <strong>владелец / группа / остальные</strong>. Каждая — <code>r</code> (чтение), <code>w</code> (запись), <code>x</code> (исполнение).</p>

<h3>Восьмеричная запись</h3>
<div class="table-wrap"><table>
<thead><tr><th>Биты</th><th>Число</th><th>Смысл</th></tr></thead>
<tbody>
<tr><td>rwx</td><td>7</td><td>всё</td></tr>
<tr><td>rw-</td><td>6</td><td>чтение+запись</td></tr>
<tr><td>r-x</td><td>5</td><td>чтение+исполнение</td></tr>
<tr><td>r--</td><td>4</td><td>только чтение</td></tr>
</tbody></table></div>
<pre><code>chmod 755 script.sh   # rwxr-xr-x
chmod 600 key         # rw------- (приватный ключ SSH)
chmod +x run.sh       # добавить исполнение
chown alice:devs file # сменить владельца и группу</code></pre>

<h3>Специальные биты — вот тут начинается безопасность</h3>
<ul>
<li><strong>SUID (4000)</strong> — файл запускается с правами <em>владельца</em>, а не запустившего. Если владелец root — программа работает как root. Мощно и опасно.</li>
<li><strong>SGID (2000)</strong> — то же для группы.</li>
<li><strong>Sticky bit (1000)</strong> — в каталоге (как <code>/tmp</code>) удалять файлы может только их владелец.</li>
</ul>
<div class="warn"><p>SUID-бит на неправильной программе = мгновенный root. Например, SUID на <code>find</code>, <code>vim</code>, <code>bash</code> позволяет любому пользователю выполнить команды от root. Именно это ищут в первую очередь при повышении привилегий.</p></div>`
        },
        {
          title: 'Пользователи, группы и sudo',
          time: '10 мин',
          html: `
<p class="lead">Кто ты в системе и что тебе можно — определяется пользователем, группами и правилами sudo. Ошибки в них — золото для атакующего.</p>

<h3>Пользователи и группы</h3>
<pre><code>whoami          # кто я
id              # мой uid, gid и группы
cat /etc/passwd # все пользователи
cat /etc/group  # все группы
groups alice    # в каких группах alice
su - bob        # переключиться на bob (нужен его пароль)</code></pre>
<p>Пользователь root имеет <strong>uid 0</strong> — это и есть суперпользователь. Любой аккаунт с uid 0 = root, даже если назван иначе (частая бэкдор-техника).</p>

<h3>sudo — контролируемое повышение</h3>
<p>sudo позволяет выполнять команды от имени root (или другого пользователя) по правилам из <code>/etc/sudoers</code>:</p>
<pre><code>sudo apt update           # выполнить как root
sudo -l                   # ЧТО мне разрешено через sudo
sudo -u www-data whoami   # выполнить от имени другого пользователя</code></pre>
<div class="tip"><p><code>sudo -l</code> — первая команда после получения доступа к пользователю. Она показывает, что тебе разрешено запускать через sudo. Часто там находится путь к root (например, «может запускать vim от root без пароля»).</p></div>

<h3>Опасные группы</h3>
<p>Членство в некоторых группах фактически = root:</p>
<ul>
<li><strong>sudo / wheel / admin</strong> — прямой доступ к sudo</li>
<li><strong>docker</strong> — можно смонтировать хостовую ФС в контейнер и стать root</li>
<li><strong>disk</strong> — прямой доступ к дискам, чтение shadow в обход прав</li>
<li><strong>lxd</strong> — аналогично docker</li>
</ul>

<div class="lab">
<div class="lab-title">Изучи свои права</div>
<ol>
<li>Выполни <code>id</code> и <code>sudo -l</code> в Kali. Что тебе разрешено?</li>
<li>Найди в системе SUID-бинарники: <code>find / -perm -4000 2>/dev/null</code>.</li>
<li>Сравни список с базой GTFOBins (см. ресурсы) — какие из них потенциально опасны.</li>
</ol>
</div>`
        },
        {
          title: 'Повышение привилегий на Linux',
          time: '15 мин',
          html: `
<p class="lead">Ты попал на хост как обычный пользователь. Цель — стать root. Это privilege escalation, ядро пентеста Linux. Разберём главные векторы и то, как их искать.</p>

<h3>Философия: ищем «что не так настроено»</h3>
<p>Privesc почти всегда — это ошибка конфигурации: лишний SUID, слабый sudo, cron от root с доступным всем скриптом, забытый пароль в файле. Задача — методично собрать эти зацепки.</p>

<h3>Главные векторы</h3>
<div class="table-wrap"><table>
<thead><tr><th>Вектор</th><th>Суть</th><th>Как искать</th></tr></thead>
<tbody>
<tr><td><strong>Sudo misconfig</strong></td><td>Разрешён запуск программы, из которой можно выйти в shell</td><td><code>sudo -l</code> + GTFOBins</td></tr>
<tr><td><strong>SUID-бинарники</strong></td><td>SUID на программе, дающей выполнение команд</td><td><code>find / -perm -4000</code></td></tr>
<tr><td><strong>Cron jobs</strong></td><td>Root запускает по расписанию скрипт, доступный тебе на запись</td><td><code>cat /etc/crontab</code>, <code>/etc/cron.*</code></td></tr>
<tr><td><strong>Слабые права файлов</strong></td><td>Доступный на запись /etc/passwd, ключи, конфиги</td><td><code>find / -writable</code></td></tr>
<tr><td><strong>Ядро/эксплойты</strong></td><td>Старое уязвимое ядро</td><td><code>uname -a</code> + поиск эксплойта</td></tr>
<tr><td><strong>Пароли в файлах</strong></td><td>Логины в конфигах, истории, скриптах</td><td><code>grep -ri password</code></td></tr>
<tr><td><strong>PATH hijacking</strong></td><td>Скрипт вызывает команду без полного пути</td><td>анализ SUID-скриптов</td></tr>
</tbody></table></div>

<h3>Пример: sudo + GTFOBins</h3>
<p>Допустим <code>sudo -l</code> показал: <code>(root) NOPASSWD: /usr/bin/find</code>. Идём на GTFOBins, находим find, и:</p>
<pre><code># find умеет выполнять команды через -exec
sudo find . -exec /bin/sh \\; -quit
# мы root
whoami   # root</code></pre>
<p>Логика: программа, разрешённая через sudo, умеет выполнять произвольные команды → значит, умеет запустить shell от root. GTFOBins — каталог таких трюков для сотен бинарников.</p>

<h3>Автоматизация разведки</h3>
<p>Вручную долго — есть скрипты, собирающие все зацепки разом:</p>
<ul>
<li><strong>LinPEAS</strong> — самый популярный, подсвечивает находки цветом</li>
<li><strong>linux-smart-enumeration (lse.sh)</strong> — компактнее, с уровнями детализации</li>
<li><strong>pspy</strong> — следит за процессами и cron без прав root (ловит скрытые задачи)</li>
</ul>
<pre><code># типичный запуск на цели
./linpeas.sh | tee linpeas_output.txt</code></pre>

<div class="danger"><p>Всё это — только в своей лаборатории или на разрешённых боксах (HTB/THM/CTF). Повышение привилегий на чужой системе без разрешения — уголовное преступление.</p></div>

<div class="lab">
<div class="lab-title">Первый root через privesc</div>
<p>На платформе TryHackMe пройди вводную комнату по Linux privesc (например, «Linux PrivEsc») или возьми лёгкий бокс на HTB. Задача:</p>
<ol>
<li>Получи доступ как обычный пользователь.</li>
<li>Запусти LinPEAS, изучи вывод.</li>
<li>Найди хотя бы один вектор (sudo/SUID/cron) и повысься до root.</li>
<li>Задокументируй цепочку — это заготовка отчёта пентестера.</li>
</ol>
</div>`
        }
      ],
      labs: [
        {
          title: 'Мини-CTF на privesc',
          html: `<p>Настрой уязвимость сам, чтобы понять её изнутри: в своей Kali создай пользователя <code>test</code>, дай ему <code>sudo -l</code>-правило NOPASSWD на безобидную на вид программу из GTFOBins (например vim или less), войди под test и повысься до root через приём с GTFOBins. Так ты прочувствуешь вектор с обеих сторон — и как атакующий, и как тот, кто такое допустил.</p>`
        }
      ],
      resources: [
        { name: 'GTFOBins', note: 'каталог приёмов privesc через легитимные бинарники — обязателен к закладке', url: 'https://gtfobins.github.io/' },
        { name: 'PEASS-ng (LinPEAS)', note: 'скрипты автоматической разведки для privesc', url: 'https://github.com/carlospolop/PEASS-ng' },
        { name: 'HackTricks — Linux Privesc', note: 'энциклопедия векторов повышения привилегий', url: 'https://book.hacktricks.xyz/' }
      ],
      quiz: [
        { q: 'Что делает SUID-бит на исполняемом файле?', opts: ['Ускоряет запуск', 'Файл выполняется с правами владельца, а не запустившего', 'Запрещает удаление', 'Шифрует файл'], a: 1, e: 'SUID заставляет программу работать с правами владельца файла. Если владелец root, программа получает права root — это ключевой вектор privesc.' },
        { q: 'Какая команда покажет, что тебе разрешено запускать через sudo?', opts: ['sudo -i', 'sudo -l', 'sudo su', 'id'], a: 1, e: 'sudo -l выводит список разрешённых через sudo команд для текущего пользователя. Первое, что смотрят при поиске privesc.' },
        { q: 'Почему членство в группе docker фактически равно root?', opts: ['docker шифрует данные', 'Можно смонтировать файловую систему хоста в контейнер и получить root-доступ', 'docker отключает sudo', 'Это неверно, docker безопасен'], a: 1, e: 'Пользователь группы docker может запустить контейнер с монтированием хостовой ФС и правами root внутри, получив полный доступ к системе.' },
        { q: 'Что такое GTFOBins?', opts: ['Антивирус для Linux', 'Каталог легитимных бинарников и способов через них выполнить команды/повысить права', 'Сканер портов', 'Менеджер пакетов'], a: 1, e: 'GTFOBins документирует, как штатные Unix-бинарники можно использовать для обхода ограничений, чтения файлов и privesc — незаменимый справочник.' },
        { q: 'Root в Linux определяется по…', opts: ['имени пользователя root', 'uid равному 0', 'членству в группе wheel', 'наличию пароля'], a: 1, e: 'Суперпользователь — это uid 0, а не конкретное имя. Любой аккаунт с uid 0 обладает правами root, что используют в бэкдорах.' }
      ]
    }
  ]
});
