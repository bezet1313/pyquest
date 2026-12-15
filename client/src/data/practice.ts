export type Mission = {
  title: string;
  prompt: string;
  starter: string;
  hint: string;
  exampleSolution: string;
  // Without an expression, compare stdout. Otherwise compare repr of the expression.
  checks: { label: string; expression?: string; expected: string }[];
};

export const missions: Record<string, Mission> = {
  "hello-world": {
    title: "Hasło do lochu",
    prompt: "Wypisz w pierwszym wierszu „Sezamie!”, a w drugim wynik dodawania 7 i 5. Pomiń cudzysłowy w wyniku.",
    starter: "# Wypisz hasło i sumę\n",
    hint: "Użyj dwóch wywołań print(). Działanie wpisz bez cudzysłowów.",
    exampleSolution: `print("Sezamie!")
print(7 + 5)`,
    checks: [{ label: "Hasło i liczba", expected: "Sezamie!\n12" }],
  },
  variables: {
    title: "Sakiewka Miry",
    prompt: "Mira znalazła trzy monety. Dodaj znalezisko do zawartości sakiewki i użyj zmiennych, by wypisać „Mira ma 12 monet.”",
    starter: `imie = "Mira"
monety = 9
znalezisko = 3
`,
    hint: "Przypisz sumę do monety. W napisie f możesz wstawić {imie} i {monety}.",
    exampleSolution: `imie = "Mira"
monety = 9
znalezisko = 3
monety = monety + znalezisko
print(f"{imie} ma {monety} monet.")`,
    checks: [{ label: "Stan sakiewki", expected: "Mira ma 12 monet." }],
  },
  "data-types": {
    title: "Fałszywe runy",
    prompt: "Napraw dwie wartości w zwoju. Zmienna runy ma zawierać liczbę całkowitą 7, a aktywna wartość logiczną True. Zachowaj oba wywołania type().",
    starter: `runy = "7"
aktywna = "True"
print(type(runy))
print(type(aktywna))`,
    hint: "Cudzysłowy zmieniają zapis 7 oraz True w napisy.",
    exampleSolution: `runy = 7
aktywna = True
print(type(runy))
print(type(aktywna))`,
    checks: [
      { label: "Typy obu wartości", expected: "<class 'int'>\n<class 'bool'>" },
      { label: "Liczba run", expression: "runy", expected: "7" },
      { label: "Stan runy", expression: "aktywna", expected: "True" },
    ],
  },
  "if-else": {
    title: "Most poborcy",
    prompt: "Napraw warunek poborcy. Przejście kosztuje 5 monet. Przy dokładnie 5 monetach bohater też ma usłyszeć „Przejdź”. Zachowaj obie gałęzie i stan sakiewki.",
    starter: `monety = 5
if monety > 5:
    print("Przejdź")
else:
    print("Wróć")`,
    hint: "Operator >= sprawdza, czy lewa strona jest większa lub równa prawej.",
    exampleSolution: `monety = 5
if monety >= 5:
    print("Przejdź")
else:
    print("Wróć")`,
    checks: [{ label: "Dokładna opłata", expected: "Przejdź" }],
  },
  loops: {
    title: "Cztery pochodnie",
    prompt: "Użyj pętli for, żeby wypisać kolejne pochodnie od „Pochodnia 1” do „Pochodnia 4”. Każdą umieść w osobnym wierszu.",
    starter: `for numer in range(1, 4):
    print(f"Pochodnia {numer}")`,
    hint: "Drugi argument range wyznacza pierwszą liczbę poza zakresem.",
    exampleSolution: `for numer in range(1, 5):
    print(f"Pochodnia {numer}")`,
    checks: [{ label: "Cztery kolejne numery", expected: "Pochodnia 1\nPochodnia 2\nPochodnia 3\nPochodnia 4" }],
  },
  "def-functions": {
    title: "Ostatnia mikstura",
    prompt: "Napisz funkcję ulecz(hp, moc, limit). Zwróć zdrowie po dodaniu mocy mikstury, najwyżej do limitu. Wszystkie liczby są nieujemne. Początkowe HP nie przekracza limitu.",
    starter: `def ulecz(hp, moc, limit):
    # Oblicz i zwróć nową liczbę HP
    return hp`,
    hint: "Porównaj sumę hp i moc z limitem. Możesz użyć if lub funkcji min(), która wybiera mniejszą wartość.",
    exampleSolution: `def ulecz(hp, moc, limit):
    return min(hp + moc, limit)`,
    checks: [
      { label: "Nadwyżka leczenia", expression: "ulecz(8, 5, 10)", expected: "10" },
      { label: "Poniżej limitu", expression: "ulecz(3, 2, 10)", expected: "5" },
      { label: "Dokładnie do limitu", expression: "ulecz(7, 3, 10)", expected: "10" },
      { label: "Pusta mikstura", expression: "ulecz(11, 0, 15)", expected: "11" },
      { label: "Powrót z zera", expression: "ulecz(0, 4, 6)", expected: "4" },
    ],
  },
  scope: {
    title: "Zaginiona premia",
    prompt: "Napraw funkcję nagroda(zloto). Ma zwracać sumę złota i globalnej premii. Zostaw wartość premii poza funkcją równą 3.",
    starter: `premia = 3

def nagroda(zloto):
    premia = 0
    return zloto + premia`,
    hint: "Wewnętrzne przypisanie tworzy lokalną zmienną o tej samej nazwie. Usuń je, aby odczytać globalną premię.",
    exampleSolution: `premia = 3

def nagroda(zloto):
    return zloto + premia`,
    checks: [
      { label: "Pusta skrzynia", expression: "nagroda(0)", expected: "3" },
      { label: "Złoto z premią", expression: "nagroda(12)", expected: "15" },
      { label: "Premia globalna", expression: "premia", expected: "3" },
    ],
  },
  lists: {
    title: "Na wierzchu plecaka",
    prompt: "Funkcja wyjmij(plecak) ma zwrócić nazwę ostatniego przedmiotu na liście. Dla pustej listy zwróć napis „pusto”.",
    starter: `def wyjmij(plecak):
    # Obsłuż pusty plecak
    return plecak[0]`,
    hint: "Najpierw sprawdź, czy len(plecak) == 0. Indeks -1 wskazuje ostatni element.",
    exampleSolution: `def wyjmij(plecak):
    if len(plecak) == 0:
        return "pusto"
    return plecak[-1]`,
    checks: [
      { label: "Dwa przedmioty", expression: "wyjmij(['mapa', 'lina'])", expected: "'lina'" },
      { label: "Jeden przedmiot", expression: "wyjmij(['klucz'])", expected: "'klucz'" },
      { label: "Pusty plecak", expression: "wyjmij([])", expected: "'pusto'" },
    ],
  },
  dicts: {
    title: "Magazyn alchemika",
    prompt: "W słowniku zapasy kluczem jest nazwa składnika, a wartością jego ilość. Napisz funkcję ile(zapasy, nazwa), która zwróci tę ilość lub 0 dla brakującego składnika.",
    starter: `def ile(zapasy, nazwa):
    # Odczytaj zapas wybranego składnika
    return 0`,
    hint: "Metoda get przyjmuje drugi argument. Słownik zwróci go, jeśli klucz nie istnieje.",
    exampleSolution: `def ile(zapasy, nazwa):
    return zapasy.get(nazwa, 0)`,
    checks: [
      { label: "Wybrany składnik", expression: "ile({'mech': 2, 'sól': 5}, 'sól')", expected: "5" },
      { label: "Inna nazwa", expression: "ile({'mech': 2}, 'mech')", expected: "2" },
      { label: "Brak klucza", expression: "ile({'mech': 2}, 'sól')", expected: "0" },
    ],
  },
  classes: {
    title: "Latarnia zwiadowcy",
    prompt: "Uzupełnij klasę Latarnia. Zapisz początkową energię w self.energia. Metoda doladuj(moc) ma dodać moc do energii latarni, zapisać ją w obiekcie i zwrócić nowy poziom energii.",
    starter: `class Latarnia:
    def __init__(self, energia):
        self.energia = 0

    def doladuj(self, moc):
        return moc`,
    hint: "W obu metodach korzystaj z self.energia. Użyj +=, aby zachować wynik ładowania w obiekcie.",
    exampleSolution: `class Latarnia:
    def __init__(self, energia):
        self.energia = energia

    def doladuj(self, moc):
        self.energia += moc
        return self.energia`,
    checks: [
      { label: "Energia początkowa", expression: "Latarnia(7).energia", expected: "7" },
      { label: "Ładowanie", expression: "Latarnia(4).doladuj(3)", expected: "7" },
      { label: "Zerowa moc", expression: "Latarnia(9).doladuj(0)", expected: "9" },
      { label: "Energia po dwóch ładowaniach", expression: "(lambda l: (l.doladuj(2), l.doladuj(3), l.energia))(Latarnia(1))", expected: "(3, 6, 6)" },
    ],
  },
  inheritance: {
    title: "Głos puszczyka",
    prompt: "Utwórz klasę Puszczyk dziedziczącą po klasie Ptak. Nie zmieniaj klasy Ptak. Puszczyk ma odziedziczyć imię i zwracać „Hu!” z metody glos().",
    starter: `class Ptak:
    def __init__(self, imie):
        self.imie = imie

    def glos(self):
        return "Ćwir!"

class Puszczyk:
    pass`,
    hint: "Wpisz klasę bazową w nawiasach po nazwie Puszczyk. Zastąp pass własną definicją glos(self).",
    exampleSolution: `class Ptak:
    def __init__(self, imie):
        self.imie = imie

    def glos(self):
        return "Ćwir!"

class Puszczyk(Ptak):
    def glos(self):
        return "Hu!"`,
    checks: [
      { label: "Dziedziczenie", expression: "issubclass(Puszczyk, Ptak)", expected: "True" },
      { label: "Odziedziczone imię", expression: "Puszczyk('Luna').imie", expected: "'Luna'" },
      { label: "Głos puszczyka", expression: "Puszczyk('Bór').glos()", expected: "'Hu!'" },
      { label: "Głos zwykłego ptaka", expression: "Ptak('Iskra').glos()", expected: "'Ćwir!'" },
    ],
  },
  "for-loops": {
    title: "Spis kryształów",
    prompt: "Napisz funkcję policz(kamienie). Użyj pętli for, aby policzyć wystąpienia napisu „rubin” na liście. Zwróć liczbę rubinów.",
    starter: `def policz(kamienie):
    licznik = 0
    # Przejdź po kamieniach
    return licznik`,
    hint: "Wewnątrz pętli porównaj nazwę kamienia z napisem „rubin”. Zwróć licznik dopiero po zakończeniu pętli.",
    exampleSolution: `def policz(kamienie):
    licznik = 0
    for kamien in kamienie:
        if kamien == "rubin":
            licznik += 1
    return licznik`,
    checks: [
      { label: "Mieszany łup", expression: "policz(['rubin', 'opal', 'rubin'])", expected: "2" },
      { label: "Jeden rubin", expression: "policz(['rubin'])", expected: "1" },
      { label: "Inne kamienie", expression: "policz(['opal', 'agat'])", expected: "0" },
      { label: "Pusty worek", expression: "policz([])", expected: "0" },
    ],
  },
  "while-loops": {
    title: "Prom przez mgłę",
    prompt: "Każdy rejs kosztuje 3 monety. Napraw funkcję rejsy(monety), aby zwracała liczbę pełnych rejsów możliwych za podaną nieujemną liczbę monet.",
    starter: `def rejsy(monety):
    liczba = 0
    while monety > 3:
        monety -= 3
        liczba += 1
    return liczba`,
    hint: "Sprawdź, co zrobi pętla, gdy w sakiewce zostaną dokładnie 3 monety.",
    exampleSolution: `def rejsy(monety):
    liczba = 0
    while monety >= 3:
        monety -= 3
        liczba += 1
    return liczba`,
    checks: [
      { label: "Za mało monet", expression: "rejsy(2)", expected: "0" },
      { label: "Jeden pełny rejs", expression: "rejsy(3)", expected: "1" },
      { label: "Dokładnie trzy rejsy", expression: "rejsy(9)", expected: "3" },
      { label: "Z resztą", expression: "rejsy(14)", expected: "4" },
    ],
  },
  "functions-basic": {
    title: "Rachunek u kupca",
    prompt: "Kupiec widzi kwotę na ekranie, ale nie może użyć jej w dalszych obliczeniach. Napraw funkcję koszt(sztuki, cena), żeby zwracała iloczyn argumentów.",
    starter: `def koszt(sztuki, cena):
    print(sztuki * cena)`,
    hint: "print() wyświetla wartość. Użyj return, żeby przekazać wynik do miejsca wywołania.",
    exampleSolution: `def koszt(sztuki, cena):
    return sztuki * cena`,
    checks: [
      { label: "Trzy fiolki", expression: "koszt(3, 7)", expected: "21" },
      { label: "Pusty koszyk", expression: "koszt(0, 5)", expected: "0" },
      { label: "Zapas prowiantu", expression: "koszt(4, 2)", expected: "8" },
    ],
  },
  "strings-methods": {
    title: "Pieczęć archiwum",
    prompt: "Napisz funkcję oczysc(haslo). Usuń białe znaki z obu końców napisu i zamień litery na małe. Zachowaj spacje wewnątrz hasła. Zwróć gotowy napis.",
    starter: `def oczysc(haslo):
    return haslo`,
    hint: "Wynik strip() też jest napisem. Możesz od razu wywołać na nim metodę lower().",
    exampleSolution: `def oczysc(haslo):
    return haslo.strip().lower()`,
    checks: [
      { label: "Skrajne spacje", expression: "oczysc('  SOWA  ')", expected: "'sowa'" },
      { label: "Polskie litery", expression: "oczysc('ZŁOTY KLUCZ')", expected: "'złoty klucz'" },
      { label: "Odstęp w środku", expression: "oczysc(' dWa  SŁoWa ')", expected: "'dwa  słowa'" },
      { label: "Same spacje", expression: "oczysc('   ')", expected: "''" },
    ],
  },
};
