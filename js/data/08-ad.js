/* ЧАСТЬ 9 — Active Directory */
window.COURSE.push({
  num: 9, id: 'activedirectory', icon: '🏢',
  title: 'Active Directory',
  desc: 'AD управляет большинством корпоративных сетей мира. Именно через него идут почти все серьёзные атаки на компании. Разбираем устройство, разведку, ключевые атаки на Kerberos и защиту.',
  modules: [
    {
      id: 'ad-attacks',
      title: 'Атаки и защита Active Directory',
      icon: '🗝️', level: 4, hours: 6,
      summary: 'Устройство домена, разведка через BloodHound, Kerberoasting и AS-REP Roasting, движение по сети до Domain Admin, и как это всё обнаруживать и защищать.',
      tags: ['ad', 'kerberos', 'bloodhound', 'kerberoasting'],
      objectives: [
        'Понимать устройство AD: домен, лес, OU, GPO, доверия',
        'Проводить разведку домена и строить граф атак в BloodHound',
        'Объяснять и проводить Kerberoasting и AS-REP Roasting (в лаборатории)',
        'Понимать путь до Domain Admin и ключевые меры защиты'
      ],
      lessons: [
        {
          title: 'Устройство Active Directory',
          time: '13 мин',
          html: `
<p class="lead">Active Directory — служба каталогов Microsoft: единая база пользователей, компьютеров и правил для всей организации. Понять её структуру — половина успеха в атаке и защите домена.</p>

<h3>Ключевые понятия</h3>
<div class="table-wrap"><table>
<thead><tr><th>Термин</th><th>Что это</th></tr></thead>
<tbody>
<tr><td><strong>Domain</strong></td><td>Логическая группа объектов с общей базой (напр. corp.local)</td></tr>
<tr><td><strong>Domain Controller (DC)</strong></td><td>Сервер с базой AD, проверяет аутентификацию</td></tr>
<tr><td><strong>Forest</strong></td><td>Верхний контейнер из одного или нескольких доменов</td></tr>
<tr><td><strong>OU</strong></td><td>Организационная единица — папка для группировки объектов</td></tr>
<tr><td><strong>GPO</strong></td><td>Групповая политика — правила, применяемые к объектам</td></tr>
<tr><td><strong>Trust</strong></td><td>Доверие между доменами/лесами</td></tr>
</tbody></table></div>

<h3>Почему AD — главная цель</h3>
<p>В корпоративной сети компьютеры и пользователи «в домене»: вход, права, доступ к ресурсам — всё через AD. Захватив AD (учётку <strong>Domain Admin</strong> или сам DC), атакующий контролирует <em>всю</em> сеть: все машины, все данные, всех пользователей. Поэтому реальные операции против компаний почти всегда сводятся к «дойти до Domain Admin».</p>

<h3>Аутентификация: снова Kerberos</h3>
<p>Мы уже касались Kerberos в модуле Windows. В AD он центральный: DC выступает как KDC, выдаёт TGT и сервисные билеты (TGS). Особенность, которую эксплуатируют: <strong>сервисные билеты шифруются хешем пароля сервисной учётки</strong> — а значит, добыв билет, можно офлайн подбирать этот пароль. Отсюда — Kerberoasting.</p>

<h3>SPN — важная деталь</h3>
<p><strong>SPN</strong> (Service Principal Name) связывает службу с учётной записью, под которой она работает. Наличие SPN у пользовательской учётки означает, что под ней крутится сервис, — и что её можно кербероастить. Поиск таких учёток — первый шаг многих атак.</p>

<div class="note"><p>Типичная лаборатория AD для тренировки: DC + пара рабочих станций + несколько пользователей с намеренными слабостями. Собери такую (GOAD, DetectionLab) — на ней отработаешь весь модуль легально.</p></div>`
        },
        {
          title: 'Разведка домена и BloodHound',
          time: '14 мин',
          html: `
<p class="lead">Попав в домен даже обычным пользователем, атакующий начинает картировать его: кто есть кто, у кого какие права, где кратчайший путь до Domain Admin. Здесь правит BloodHound.</p>

<h3>Ручная разведка</h3>
<pre><code># встроенные средства Windows
net user /domain                 # пользователи домена
net group "Domain Admins" /domain  # кто в админах домена
nltest /dclist:corp              # контроллеры домена

# PowerView (PowerShell)
Get-NetUser | select samaccountname
Get-NetGroupMember "Domain Admins"
Get-NetComputer
# найти учётки с SPN (цели Kerberoasting)
Get-NetUser -SPN</code></pre>
<p>С Linux то же делают через инструменты impacket, ldapsearch, а также <strong>nxc</strong> (crackmapexec) для массового опроса.</p>

<h3>BloodHound — граф атак</h3>
<p>Идея гениальна: AD — это граф связей (кто в какой группе, кто где админ, кто может сбросить чей пароль). Вручную распутать тысячи связей невозможно, а BloodHound строит граф и находит <strong>кратчайший путь</strong> от твоей учётки до Domain Admin.</p>
<ol>
<li><strong>Сборщик</strong> (SharpHound/BloodHound.py) выкачивает данные домена.</li>
<li>Загружаешь их в BloodHound.</li>
<li>Запрос «Shortest Path to Domain Admins» рисует цепочку: user → состоит в группе → имеет права на → ... → Domain Admin.</li>
</ol>
<pre><code># сбор данных с Linux (impacket-совместимо)
bloodhound-python -u user -p 'Password1' -d corp.local -c all -ns &lt;DC_IP&gt;
# или SharpHound на Windows-хосте</code></pre>

<h3>Что ищем в графе</h3>
<ul>
<li><strong>Kerberoastable</strong> учётки (есть SPN) — цель для офлайн-подбора.</li>
<li><strong>AS-REP roastable</strong> (не требуют преаутентификации).</li>
<li><strong>Опасные ACL</strong>: кто может сбросить пароль, добавить себя в группу, изменить объект.</li>
<li><strong>Сессии админов</strong> на доступных машинах — где «поймать» их учётку.</li>
</ul>

<div class="tip"><p>BloodHound перевернул пентест AD: то, что раньше искали неделями вручную, теперь видно за минуты. Обязательно освой его — и как атакующий, и как защитник (BloodHound помогает находить и <em>устранять</em> опасные пути).</p></div>`
        },
        {
          title: 'Kerberoasting, AS-REP Roasting и путь к Domain Admin',
          time: '15 мин',
          html: `
<p class="lead">Разберём две «фирменные» атаки AD, которые работают даже от обычного пользователя, и общий путь эскалации до полного контроля над доменом.</p>

<h3>Kerberoasting</h3>
<p>Логика по шагам:</p>
<ol>
<li>Любой доменный пользователь может запросить сервисный билет (TGS) для учётки с SPN.</li>
<li>Этот билет зашифрован <strong>хешем пароля сервисной учётки</strong>.</li>
<li>Атакующий выгружает билет и офлайн подбирает пароль по словарю — DC об этом не узнает (перебор идёт локально).</li>
<li>Сервисные учётки часто имеют слабые, редко меняемые пароли и высокие права → джекпот.</li>
</ol>
<pre><code># impacket: запросить и получить хеши кербероастинга
GetUserSPNs.py corp.local/user:'Password1' -dc-ip &lt;DC_IP&gt; -request
# офлайн-подбор
hashcat -m 13100 hashes.txt rockyou.txt</code></pre>

<h3>AS-REP Roasting</h3>
<p>Если у учётки отключена преаутентификация Kerberos, можно запросить у DC ответ AS-REP, зашифрованный хешем её пароля — <em>вообще не зная пароль</em>. Дальше — офлайн-подбор.</p>
<pre><code>GetNPUsers.py corp.local/ -usersfile users.txt -dc-ip &lt;DC_IP&gt;
hashcat -m 18200 asrep_hashes.txt rockyou.txt</code></pre>

<h3>Типичный путь до Domain Admin</h3>
<ol>
<li><strong>Точка входа</strong> — фишинг, слабый пароль, уязвимый сервис → доступ обычным пользователем.</li>
<li><strong>Разведка</strong> — BloodHound строит граф путей.</li>
<li><strong>Сбор учёток</strong> — Kerberoasting/AS-REP, дамп из памяти, поиск паролей в SYSVOL/GPP.</li>
<li><strong>Lateral movement</strong> — Pass-the-Hash/билеты, переход на машины с сессиями админов.</li>
<li><strong>Эскалация</strong> — добыть учётку с высокими правами по пути из графа.</li>
<li><strong>Компрометация домена</strong> — DCSync (сымитировать DC и выкачать все хеши), захват DC.</li>
</ol>
<div class="warn"><p><strong>DCSync</strong> и <strong>Golden Ticket</strong> — вершина: имея нужные права, атакующий выкачивает хеш служебной учётки <code>krbtgt</code> и подделывает билеты на кого угодно, получая практически неистребимый доступ. Поэтому смена пароля krbtgt — обязательный шаг при восстановлении после компрометации домена.</p></div>

<h3>Защита AD (что реально работает)</h3>
<ul>
<li><strong>Сложные пароли сервисных учёток</strong> или переход на gMSA (managed service accounts) — убивает Kerberoasting.</li>
<li><strong>Включить преаутентификацию</strong> везде — против AS-REP Roasting.</li>
<li><strong>Tiering администраторов</strong> — админы домена не логинятся на рядовые станции (чтобы негде было украсть их учётку).</li>
<li><strong>LAPS</strong> — уникальные пароли локальных админов (против lateral movement).</li>
<li><strong>Мониторинг</strong> — аномальные запросы TGS, DCSync с не-DC, использование BloodHound-подобной активности.</li>
<li><strong>Регулярный аудит путей атаки самим BloodHound</strong> и устранение опасных ACL.</li>
</ul>

<div class="lab">
<div class="lab-title">Пройди домен от входа до DA</div>
<ol>
<li>Разверни уязвимую AD-лабораторию (GOAD — «Game of Active Directory» — отличный вариант).</li>
<li>Получи доступ обычным пользователем, собери данные BloodHound.</li>
<li>Проведи Kerberoasting и/или AS-REP Roasting, подбери пароль.</li>
<li>По графу BloodHound проложи путь и дойди до Domain Admin.</li>
<li>Задокументируй цепочку и предложи меры защиты для каждого шага.</li>
</ol>
</div>`
        }
      ],
      labs: [
        {
          title: 'AD-полигон и TryHackMe',
          html: `<p>AD — обширная тема, нужен системный полигон:</p>
          <ol>
            <li>Разверни GOAD или пройди путь «Active Directory» на TryHackMe/HackTheBox Academy.</li>
            <li>Отработай каждую атаку по отдельности, понимая механику, а не копируя команды.</li>
            <li>Для каждой атаки выпиши: как обнаружить (Blue Team) и как предотвратить.</li>
            <li>Разбери реальные отчёты об атаках через AD (ransomware-группы почти всегда идут этим путём).</li>
          </ol>`
        }
      ],
      resources: [
        { name: 'BloodHound', note: 'граф атак на Active Directory — обязательный инструмент', url: 'https://bloodhound.readthedocs.io/' },
        { name: 'GOAD (Game of Active Directory)', note: 'готовая уязвимая AD-лаборатория', url: 'https://github.com/Orange-Cyberdefense/GOAD' },
        { name: 'HackTricks — Active Directory', note: 'энциклопедия атак на AD', url: 'https://book.hacktricks.xyz/windows-hardening/active-directory-methodology' }
      ],
      quiz: [
        { q: 'Почему захват учётки Domain Admin так критичен?', opts: ['Она даёт доступ в интернет', 'Она даёт контроль над всей доменной сетью: всеми машинами, данными и пользователями', 'Она ускоряет вход', 'Она нужна только для печати'], a: 1, e: 'Domain Admin контролирует весь домен. Его компрометация означает полный доступ ко всей корпоративной инфраструктуре — конечная цель большинства атак.' },
        { q: 'На чём основан Kerberoasting?', opts: ['На слабом TLS', 'Любой пользователь может получить сервисный билет, зашифрованный хешем пароля сервисной учётки, и подбирать его офлайн', 'На переполнении буфера', 'На фишинге'], a: 1, e: 'Kerberoasting эксплуатирует то, что TGS для учётки с SPN шифруется её хешем. Билет добывают и подбирают пароль офлайн — DC этого не видит.' },
        { q: 'Что делает BloodHound?', opts: ['Сканирует порты', 'Строит граф связей AD и находит кратчайший путь до Domain Admin', 'Шифрует трафик', 'Подбирает пароли'], a: 1, e: 'BloodHound визуализирует AD как граф прав и связей, автоматически находя цепочки эскалации до Domain Admin, которые вручную искать неделями.' },
        { q: 'Чем опасен Golden Ticket / компрометация krbtgt?', opts: ['Ничем особенным', 'Позволяет подделывать Kerberos-билеты на любого пользователя, давая устойчивый доступ ко всему домену', 'Только замедляет DC', 'Ломает только одну машину'], a: 1, e: 'Хеш krbtgt позволяет ковать TGT на кого угодно (Golden Ticket). Это почти неистребимый доступ — поэтому при восстановлении домена пароль krbtgt меняют дважды.' },
        { q: 'Какая мера напрямую убивает Kerberoasting?', opts: ['Смена порта DC', 'Длинные сложные пароли сервисных учёток или переход на gMSA', 'Отключение HTTPS', 'Удаление BloodHound'], a: 1, e: 'Атака держится на слабых паролях сервисных учёток. Стойкие пароли или gMSA (управляемые учётки с авто-ротацией) делают офлайн-подбор бесполезным.' }
      ]
    }
  ]
});
