# PyQuest 1.1

Polskojęzyczna gra do nauki podstaw Pythona w klimacie lochów. Interfejs wykorzystuje React, Vite i TypeScript. Wersja webowa zapisuje wyniki przez Express i SQLite. Adapter lokalny korzysta z localStorage w środowisku oznaczonym jako natywne.

## Uruchomienie

Zalecane środowisko to Node.js 22 LTS lub 24 oraz Python 3 do testowania materiałów. Użyj npm i zainstaluj zależności z pliku blokady.

```sh
npm ci
npm run dev
```

Otwórz [localhost:5000](http://localhost:5000). Kompilację produkcyjną uruchom poleceniami poniżej.

```sh
npm run build
npm start
```

Baza domyślnie znajduje się w pliku `data.db`. Możesz zmienić jej ścieżkę przez `PYQUEST_DB_PATH`. Przed pierwszym uruchomieniem nowej wersji wykonaj kopię istniejącej bazy przy zatrzymanym serwerze. Uruchomienie tworzy brakującą tabelę prób i indeksy. Zaktualizuj klienta i serwer równocześnie, ponieważ API przyjmuje teraz odpowiedzi z identyfikatorem próby. Starsze klienty muszą odświeżyć stronę.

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
- Pierwsze ćwiczenie z kodem sprawdza składnię pojedynczego wywołania print z literałem Ala. Gra nie wykonuje dowolnych programów użytkownika.
- Po potwierdzeniu odpowiedzi gracz decyduje, kiedy przejść dalej. Szkic kodu i wcześniej potwierdzone odpowiedzi są przechowywane lokalnie na urządzeniu.
- Za bezbłędną próbę przysługuje 25% premii. Za kolejną zaliczoną próbę otrzymujesz tylko przyrost względem rekordu XP. Cała kampania daje do 713 XP. Awans następuje co 75 XP do poziomu 10.
- Dzienny cel zlicza różne zaliczone lekcje w danym dniu według strefy Europe/Warsaw. Ponowienie tej samej próby po utracie połączenia nie nalicza ponownie nagrody.
- Dotychczasowe XP i zaliczenia pozostają. Poziom jest obliczany według nowych progów. Dla wcześniejszych zaliczeń szacujemy wypłacone XP na podstawie ostatniego zapisanego wyniku, o ile istnieje. Bez wyniku historycznego nie wypłacamy dodatkowych XP za tę lekcję. Starszej lokalnej passy nie przypisujemy automatycznie do profilu.

## Weryfikacja

```sh
npm run check
npm test
npm run build
python3 -m pip install playwright
python3 -m playwright install chromium
npm run test:browser
```

Testy korzystają z odizolowanych baz. Zmienna `PYTHON` wskazuje interpreter dla testów treści w Node. Test przeglądarkowy można też wywołać przez `python tests/browser.py` z opcjonalną zmienną `CHROMIUM_PATH` wskazującą lokalny plik wykonywalny Chromium.

## Ograniczenia

To wersja do użytku lokalnego lub w zaufanej grupie. Profil jest powiązany z identyfikatorem na urządzeniu. Brakuje logowania i autoryzacji właściciela profilu. Odłączenie postaci nie usuwa jej z rankingu. Reset usuwa postęp i historię danej postaci oraz szkice w bieżącej przeglądarce. Przed publicznym udostępnieniem trzeba dodać kontrolę dostępu i odzyskiwanie konta.
