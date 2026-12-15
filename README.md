# PyQuest 2.0 · Dolina Iskier (alpha 1)

Polskojęzyczna gra do nauki podstaw Pythona w klimacie lochów. Interfejs wykorzystuje React, Vite i TypeScript. Wersja webowa zapisuje wyniki przez Express i SQLite. Adapter lokalny korzysta z localStorage w środowisku oznaczonym jako natywne.

## Pierwszy region RPG

Wybierz **PyQuest 2.0** na stronie głównej albo otwórz `#/quest`. Na telefonie uruchom stronę HTTPS w Safari. Zachowano klasyczną kampanię, arenę i pracownię. Nowa wyprawa obejmuje Dolinę Iskier i Twierdzę Początków. To pierwszy rozdział o zmiennych i typach. Kolejne lochy i oswajanie stworzeń pozostają poza tym wydaniem.

1. W obozie zacznij od nauki umiejętności i założenia pancerza. Przyciski wstawiają kod do edytora. Dopiero **Uruchom kod** wykonuje program w Pythonie.
2. Przemieść się od ogniska na północ. Wejdź do twierdzy komendą `enter()`. Po zmianie mapy rozpocznij kolejny program.
3. Znajdź Golema Napisów cztery pola dalej na północ. Po zwycięstwie wybierz się do skarbca na wschodzie lub do Strażnika Typów trzy pola na północ. Podatność Strażnika zmienia się po każdym celnym ataku.
4. Po pokonaniu Strażnika stań przy portalu na polu (8, 2). Użyj `enter()`, by wyzwać Camchee. To on otworzył szczelinę, przez którą monstra zaatakowały PyLandię. Kolejne fazy wymagają typu `str`, kontry typu `bool` i kontry typu `float`. Nagrodą za zwycięstwo jest talizman Serce PyLandii.
5. Odwiedź Mirę i kram w dolinie. Rozmowa przez `talk()`, zbiór ziół przez `collect()` i warzenie przez `craft("potion")` pozwolą wykonać poboczne zadanie. Położenie obiektów i przykłady znajdziesz w **Księdze**.

```python
learn("insight")
equip("robe")
kroki = 5
move("north", kroki)
enter()
```

Walka rozlicza jedną akcję na program. Unik i kontratak stanowią parę. Przykład na Golema korzysta z kierunku zapowiedzianego ciosu.

```python
moc = "iskra"
if enemy.attack_direction == "up":
    dodge("back")
else:
    dodge("left")
counterattack(moc)
```

- **Przeczucie** kosztuje jeden punkt. Przed nieskuteczną akcją umożliwia poprawę kodu lub świadome wykonanie ryzykownego ruchu. Błąd Pythona zawsze anuluje cały plan. Po prawidłowym uruchomieniu przeszkoda, przeciwnik i zmiana mapy zatrzymują kolejne kroki.
- **Czas odnowienia** wszystkich umiejętności wynosi od 1 do 3 pełnych tur walki. Zdolności uruchamiają się przy spełnieniu ich warunków. Przeczucie zużywa się już przy ostrzeżeniu. Anulowanie ataku zachowuje turę i HP. Do następnego ostrzeżenia muszą minąć dwie rozegrane tury. Odnowienia nie przyspiesza błąd składni, odświeżenie strony ani chodzenie. Użyj `rest()` przy ognisku, aby odnowić zdolności. W Pythonie odczytasz czas odnowienia przez `player.cooldowns.get("insight", 0)`.
- **Rozwój** obejmuje 12 umiejętności, 4 ścieżki i 10 przedmiotów. Bohater dostaje punkt co poziom aż do 50. Nowe spotkania skalują się z poziomem. Po porażce bohater wraca do ogniska. Przy miejscu porażki użyj `recover()` do odzyskania utraconego złota.
- **Funkcje** przechowują własny kod ładowany w każdej turze. Skrypt widzi początkowy stan tury, a zaplanowane ruchy aktualizują przewidywane współrzędne. Właściwe akcje rozlicza gra. W jednym programie można zaplanować do 40 akcji. Długie lub nieskończone pętle zatrzyma limit wykonania.
- **Zapis** wyprawy jest lokalny dla postaci i przeglądarki, także w wydaniu z serwerem. Własne XP, stan walki, sprzęt, funkcje i kod RPG są niezależne od klasycznej kampanii. Wyczyszczenie danych strony lub reset postępu w profilu usuwa również ten zapis.

## Uruchomienie

Zalecane środowisko to Node.js 22 LTS lub 24 oraz Python 3.9 lub nowszy do testowania materiałów. Użyj npm i zainstaluj zależności z pliku blokady.

```sh
npm ci
npm run dev
```

Otwórz [localhost:5000](http://localhost:5000). Kompilację produkcyjną uruchom poleceniami poniżej.

```sh
npm run build
npm start
```

Baza domyślnie znajduje się w pliku `data.db`. Możesz zmienić jej ścieżkę przez `PYQUEST_DB_PATH`. Przed pierwszym uruchomieniem nowej wersji wykonaj kopię istniejącej bazy przy zatrzymanym serwerze. Wersja 1.2 korzysta ze schematu 1.1. Zaktualizuj klienta i serwer jednocześnie, ponieważ zmienił się format odpowiedzi programistycznych. Serwer przyjmuje też zapisane próby z 1.1.

## Arena strażników

Wybierz **Arena strażników** na mapie lub w karcie postaci. Arena jest opcjonalna i niezależna od odblokowanych lekcji. Pierwsza walka jest dostępna od razu. Każda wygrana otwiera następne starcie. Sześć pojedynków zawiera 12 nowych zadań i 43 przypadki testowe w Pyodide.

- Pokonanie strażnika wymaga rozwiązania dwóch zadań z jego rozdziału. „Uruchom” pozwala eksperymentować. „Zatwierdź” uruchamia testy. Poprawny kod otwiera pieczęć. Nieudana próba kosztuje serce lub zużywa tarczę. Przerwanie programu, przekroczenie czasu i błąd ładowania interpretera nie odbierają serca.
- Zaczynasz z trzema sercami. Po utracie ostatniego serca możesz zacząć pojedynek od pierwszej fazy. Kod każdej fazy jest zapisywany oddzielnie. Wyjście z areny nie przerywa zapisanego pojedynku.
- Po pierwszym zwycięstwie nad każdym strażnikiem rośnie ranga i otrzymujesz jedną nagrodę. Powtórki zachowują zdobyte przedmioty i rangę. Wybierz jeden z czterech talizmanów przed nową walką. Każdej z dwóch zdobytych umiejętności można użyć raz na pojedynek.
- Postęp areny jest przechowywany lokalnie dla danej postaci. Gra zachowuje XP i odblokowane lekcje z wersji 1.2. Reset postaci usuwa też lokalny ekwipunek, szkice i zwycięstwa na arenie.

| Strażnik | Temat | Nagroda |
|---|---|---|
| Ćma Iskra | Zmienne, napisy i liczby | Rubin życia, dodatkowe serce |
| Żuraw Mgły | Warunki i pętle | Odnowa, przywrócenie serca |
| Tkacz Snów | Funkcje i zasięg | Pieczęć opieki, tarcza na starcie |
| Jeleń Gaju | Listy i słowniki | Osłona, tarcza na wybrany moment |
| Żółw Archiwista | Klasy i dziedziczenie | Kropla źródła, leczenie po pierwszej fazie |
| Smok Zorzy | Pętle i napisy | Korona mistrza, tarcza w każdej fazie |

## Pracownia Pythona

Na mapie wybierz **Pracownia Pythona**. W menu znajdziesz własny edytor oraz 15 misji z 44 testami. Możesz też otworzyć misję bezpośrednio z lekcji. Na ekranie teorii przycisk **Edytuj i uruchom** pozwala zmieniać przykład z danej lekcji.

1. Wpisz program. Tab zwiększa wcięcie, Shift + Tab je zmniejsza. Escape, a następnie Tab, przenosi fokus poza edytor. Na telefonie użyj przycisków nad kodem.
2. Jeśli używasz `input()`, rozwiń pole danych wejściowych i wpisz każdą odpowiedź w osobnym wierszu.
3. **Uruchom** lub Ctrl / ⌘ + Enter wyświetla wynik bez oceny. **Zatrzymaj** przerywa program. Po błędzie sprawdź wskazany wiersz i podpowiedź w konsoli.
4. W misji kliknij **Sprawdź**. Gra porównuje wydruk lub wartości wyrażeń z oczekiwaniami. Każdy test uruchamia program z nowym słownikiem zmiennych i od początku czyta dane wejściowe. Zobaczysz wynik każdego przypadku i wydruk z pierwszego testu.
5. Kod i zaliczenia misji są zapisywane lokalnie dla danej postaci. Przykłady z teorii służą do krótkich eksperymentów. Trening nie zużywa serc i nie wpływa na XP, passę ani cel dzienny.

Przykład z misji „Ostatnia mikstura” można rozwiązać na kilka sposobów. Testy wywołują funkcję `ulecz(hp, moc, limit)` dla pięciu zestawów argumentów. Sprawdzają między innymi pustą miksturę i przekroczenie limitu zdrowia. Zwrócenie wyniku przez `return` ma znaczenie, ponieważ samo wypisanie go przez `print` pozostawi wartość `None`.

## Wykonywanie kodu i wersja offline

Kod działa w przeglądarce dzięki Pyodide 0.27.7 z CPythonem 3.12.7. Wersja webowa pobiera około 13,85 MB plików interpretera z serwera gry przy pierwszym wykonaniu. Każde uruchomienie tworzy osobny Web Worker w izolowanej ramce, która nie ma dostępu do danych profilu. Zasoby i bibliotekę standardową dostarcza aplikacja. Pracownia nie obsługuje instalowania pakietów z internetu. Licencje i adresy źródeł zawiera [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt).

Limit edytora wynosi 8192 znaki. Inicjalizacja ma osobny limit 60 sekund. Wykonanie całego programu wraz z testami może trwać 3 sekundy. Każdy strumień konsoli mieści do 4096 znaków. Obcięcie wyniku, wyjątek lub przerwanie blokuje zaliczenie. Gra wymaga obsługi WebAssembly, Web Workers i lokalnego przechowywania danych.

Aby utworzyć jeden plik HTML z grą, interpreterem i materiałami, wykonaj poniższe polecenie po instalacji zależności.

```sh
npm run build:offline
```

Otwórz `dist/PyQuest_2.0_offline.html` w przeglądarce. Plik działa bez serwera. Korzysta z osobnego lokalnego profilu, a widoczność zapisu może zależeć od przeglądarki i ścieżki pliku. Zmiana urządzenia lub usunięcie danych przeglądarki może spowodować utratę postępu.

## Kampania

| Rozdział | Lekcje | Zadania |
|---|---|---:|
| Podstawy Pythona | Pierwszy program, zmienne, typy | 9 |
| Sterowanie przepływem | Instrukcje warunkowe, pętle | 6 |
| Funkcje | Definiowanie funkcji, zasięg | 5 |
| Struktury danych | Listy, słowniki | 5 |
| Programowanie obiektowe | Klasy i obiekty, dziedziczenie | 5 |
| Powtórka i praktyka | for, while, funkcje w praktyce, napisy | 16 |

- Trzy błędy kończą próbę. Zaliczenie wymaga co najmniej dwóch trzecich poprawnych odpowiedzi, czyli 2/2, 2/3 lub 3/4. Zadanie pisania kodu jest obowiązkowe.
- W pierwszej lekcji możesz testować kod dowolną liczbę razy. **Zatwierdź** ocenia wykonanie. Program ma wypisać dokładnie `Ala`. Dozwolony jest jeden końcowy znak nowego wiersza. Inne pytania zachowują zasady quizu, uzupełniania luk i porządkowania kodu.
- Po potwierdzeniu odpowiedzi gracz decyduje, kiedy przejść dalej. Szkic kodu i wcześniej potwierdzone odpowiedzi są przechowywane lokalnie na urządzeniu.
- Za bezbłędną próbę przysługuje 25% premii. Za kolejną zaliczoną próbę otrzymujesz tylko przyrost względem rekordu XP. Cała kampania daje do 713 XP. Awans następuje co 75 XP do poziomu 10.
- Dzienny cel zlicza różne zaliczone lekcje w danym dniu według strefy Europe/Warsaw. Ponowienie tej samej próby po utracie połączenia nie nalicza ponownie nagrody.
- Dotychczasowe XP i zaliczenia pozostają. Poziom jest obliczany według nowych progów. Dla wcześniejszych zaliczeń szacujemy wypłacone XP na podstawie ostatniego zapisanego wyniku, o ile istnieje. Bez wyniku historycznego nie wypłacamy dodatkowych XP za tę lekcję. Starszej lokalnej passy nie przypisujemy automatycznie do profilu.

## Weryfikacja

```sh
npm run check
npm test
npm run build:offline
python3 -m pip install playwright
python3 -m playwright install chromium
npm run test:browser
```

Testy korzystają z odizolowanych baz. Po kompilacji offline test przeglądarkowy dodatkowo otwiera plik HTML z wyłączoną siecią i sprawdza trwałość zaliczenia po odświeżeniu. Zmienna `PYTHON` wskazuje interpreter dla testów treści w Node. Test przeglądarkowy można też wywołać przez `python tests/browser.py` z opcjonalną zmienną `CHROMIUM_PATH` wskazującą lokalny plik wykonywalny Chromium.

## Ograniczenia

To wersja do użytku lokalnego lub w zaufanej grupie. W kampanii klient 1.2 wysyła dla pytania programistycznego wynik i informację o błędzie. Serwer oblicza XP, ale ufa przesłanemu wynikowi i sam nie uruchamia kodu gracza. Testy edukacyjne oceniają konkretne przypadki. Nie gwarantują użycia wskazanego algorytmu ani odporności na manipulację. Limit czasu nie ogranicza bezpośrednio zużycia pamięci. Uruchamiaj własne ćwiczenia i znany kod.

Profil jest powiązany z identyfikatorem na urządzeniu. Brakuje logowania i autoryzacji właściciela profilu. Odłączenie postaci nie usuwa jej z rankingu. Reset usuwa postęp i historię danej postaci oraz szkice w bieżącej przeglądarce. Przed publicznym udostępnieniem trzeba dodać kontrolę dostępu i odzyskiwanie konta.

## Uruchamianie na iPhonie

Otwórz adres HTTPS gry bezpośrednio w Safari. Podgląd pobranego pliku HTML może nie uruchamiać skryptów. Przy pierwszym wykonaniu kodu pozostaw stronę na pierwszym planie, aż pojawi się wynik.

Do hostingu bez serwera Express służy `npm run build:static`. Wystaw cały katalog `dist/static` przez HTTPS razem z plikami w `assets`. Ta wersja przechowuje postaci, wyniki i szkice w przeglądarce. Inny adres lub inna przeglądarka oznacza osobny zapis. Zachowaj stare dane, jeśli chcesz wrócić do wcześniejszej wersji. Do dystrybucji dołącz `THIRD_PARTY_NOTICES.txt`.

Test mobilny używa WebKit z profilem iPhone 17 Pro. Wymaga aktualnego Playwrighta z tym profilem. Po zbudowaniu wydania statycznego uruchom `python3 -m playwright install webkit` oraz `npm run test:mobile`. Opcjonalnie można ustawić `WEBKIT_PATH`. Test obejmuje widok bez JavaScriptu, dotyk, kolejne uruchomienia Pythona i zapis po odświeżeniu.

Po `npm run build:static` uruchom także `npm run test:arena`. Test WebKit przechodzi wszystkie 12 faz, sprawdza przegraną, wznowienie pojedynku, wyposażenie, użycie zdolności oraz zapis postępów.


Po zbudowaniu wydania statycznego `npm run test:quest` uruchamia testy komend w CPythonie i przejście pierwszego lochu w WebKit. Obejmuje zakup Przeczucia, założenie pancerza, błąd składni, anulowanie ataku, zapis czasu odnowienia, przeładowanie strony, cztery typy Strażnika i finał z Camchee. Testy reguł i map uruchamia `npm test`.
