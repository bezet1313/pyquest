import type { Mission } from "./practice";

// A phase uses the same editor, Python runner and comparison rules as a mission.
export type BossPhase = Mission;
export type Boss = {
  id: string;
  name: string;
  icon: string;
  story: string;
  phases: [BossPhase, BossPhase];
};

export const bosses: Boss[] = [
  {
    id: "basics",
    name: "Ćma Iskra",
    icon: "🦋",
    story: "W lochu zgasły lampy. Iskra poprowadzi świetliki, jeśli rozpozna swoje imię.",
    phases: [
      {
        title: "Zawołanie",
        prompt: "Popraw imię w zmiennej imie na „Iskra”. Wypisz dokładnie „Leć, Iskra!” w jednym wierszu.",
        starter: `imie = "iskra"
print(imie)`,
        hint: "W napisie poprzedzonym literą f umieść nazwę zmiennej w nawiasach klamrowych. Pamiętaj o przecinku i spacji.",
        exampleSolution: `imie = "Iskra"
print(f"Leć, {imie}!")`,
        checks: [
          { label: "Imię przewodniczki", expression: "imie", expected: "'Iskra'" },
          { label: "Pełne zawołanie", expected: "Leć, Iskra!" },
        ],
      },
      {
        title: "Dwa roje",
        prompt: "Zapisz liczebność rojów jako liczby całkowite. Zmienna lewy ma mieć wartość 3, a prawy 5. Oblicz ich sumę w zmiennej razem i wypisz ją.",
        starter: `lewy = "3"
prawy = "5"
razem = lewy + prawy
print(razem)`,
        hint: "Plus łączy dwa napisy w jeden. Sprawdź, co odróżnia zapis liczby od zapisu tekstu.",
        exampleSolution: `lewy = 3
prawy = 5
razem = lewy + prawy
print(razem)`,
        checks: [
          { label: "Lewy rój", expression: "lewy", expected: "3" },
          { label: "Prawy rój", expression: "prawy", expected: "5" },
          { label: "Liczba świetlików", expression: "razem", expected: "8" },
          { label: "Wydruk sumy", expected: "8" },
        ],
      },
    ],
  },
  {
    id: "control-flow",
    name: "Żuraw Mgły",
    icon: "🪶",
    story: "Podziemne jezioro spowiła mgła. Żuraw czeka na melodię, która wskaże mu drogę do brzegu.",
    phases: [
      {
        title: "Pięć nut",
        prompt: "Dla liczb od 0 do 4 wypisz po jednej nucie w wierszu. Dla 0 wypisz „cisza”, dla 1 i 2 „tik”, a dla 3 i 4 „ton”.",
        starter: `for n in range(5):
    if n < 3:
        print("tik")
    elif n == 0:
        print("cisza")
    else:
        print("ton")`,
        hint: "Python wybiera pierwszą pasującą gałąź. Sprawdź, który warunek przechwytuje zero.",
        exampleSolution: `for n in range(5):
    if n == 0:
        print("cisza")
    elif n < 3:
        print("tik")
    else:
        print("ton")`,
        checks: [
          { label: "Rytm żurawia", expected: "cisza\ntik\ntik\nton\nton" },
        ],
      },
      {
        title: "Ostatni podmuch",
        prompt: "Zacznij z 8 warstwami mgły. W pętli while usuwaj po 2 warstwy i licz podmuchy w zmiennej razy. Po każdym podmuchu wypisz pozostałą liczbę warstw, także zero.",
        starter: `mgla = 8
razy = 0
while mgla > 2:
    mgla = mgla - 2
    print(mgla)`,
        hint: "Gdy zostały dwie warstwy, potrzebny jest jeszcze jeden podmuch. Zwiększ licznik wewnątrz pętli.",
        exampleSolution: `mgla = 8
razy = 0
while mgla > 0:
    mgla = mgla - 2
    razy += 1
    print(mgla)`,
        checks: [
          { label: "Kolejne podmuchy", expected: "6\n4\n2\n0" },
          { label: "Czyste powietrze", expression: "mgla", expected: "0" },
          { label: "Licznik podmuchów", expression: "razy", expected: "4" },
        ],
      },
    ],
  },
  {
    id: "functions",
    name: "Tkacz Snów",
    icon: "🕷️",
    story: "Tkacz rozpina nad wodą most z pajęczej nici. Najpierw musi odmierzyć każdy splot.",
    phases: [
      {
        title: "Miara nici",
        prompt: "Funkcja nic(sploty, metry) ma zwracać łączną długość nici. Każdy splot zużywa tyle metrów, ile podaje drugi argument.",
        starter: `def nic(sploty, metry):
    print(sploty + metry)`,
        hint: "Pomnóż liczbę splotów przez długość jednego. Do przekazania wyniku wywołującemu służy return.",
        exampleSolution: `def nic(sploty, metry):
    return sploty * metry`,
        checks: [
          { label: "Trzy sploty", expression: "nic(3, 5)", expected: "15" },
          { label: "Pusta rama", expression: "nic(0, 7)", expected: "0" },
          { label: "Krótka nić", expression: "nic(6, 1)", expected: "6" },
        ],
      },
      {
        title: "Zapas na węzły",
        prompt: "W zapasie jest 12 metrów nici. Funkcja brakuje(cel) ma zwrócić liczbę brakujących metrów albo 0, jeśli nici wystarczy. Odczytaj globalny zapas bez zmieniania go.",
        starter: `zapas = 12

def brakuje(cel):
    zapas = 0
    return cel - zapas`,
        hint: "Lokalna zmienna zasłania globalną. Przed odejmowaniem sprawdź, czy cel przekracza zapas.",
        exampleSolution: `zapas = 12

def brakuje(cel):
    if cel > zapas:
        return cel - zapas
    return 0`,
        checks: [
          { label: "Za krótka nić", expression: "brakuje(20)", expected: "8" },
          { label: "Dokładnie tyle, ile trzeba", expression: "brakuje(12)", expected: "0" },
          { label: "Nić w nadmiarze", expression: "brakuje(5)", expected: "0" },
          { label: "Zapas po obliczeniach", expression: "(brakuje(9), zapas)", expected: "(0, 12)" },
        ],
      },
    ],
  },
  {
    id: "data-structures",
    name: "Jeleń Gaju",
    icon: "🦌",
    story: "Za mostem rośnie sad. Jeleń szuka dojrzałych owoców i prowadzi spis zbiorów.",
    phases: [
      {
        title: "Kosz owoców",
        prompt: "Funkcja zbierz(wagi) ma zwrócić nową listę wag od 10 gramów wzwyż. Zachowaj kolejność i powtórzenia.",
        starter: `def zbierz(wagi):
    kosz = []
    for w in wagi:
        kosz.append(w)
    return kosz`,
        hint: "Dodawaj owoc do kosza tylko wtedy, gdy spełnia warunek. Owoc ważący dokładnie 10 gramów też pasuje.",
        exampleSolution: `def zbierz(wagi):
    kosz = []
    for w in wagi:
        if w >= 10:
            kosz.append(w)
    return kosz`,
        checks: [
          { label: "Różne rozmiary", expression: "zbierz([12, 4, 10, 12])", expected: "[12, 10, 12]" },
          { label: "Same drobne owoce", expression: "zbierz([9, 2])", expected: "[]" },
          { label: "Pusty sad", expression: "zbierz([])", expected: "[]" },
          { label: "Kolejność zbioru", expression: "zbierz([11, 20, 10])", expected: "[11, 20, 10]" },
        ],
      },
      {
        title: "Księga zbiorów",
        prompt: "Napisz spis(owoce). Z listy nazw owoców utwórz i zwróć słownik, w którym każdej nazwie odpowiada liczba jej wystąpień.",
        starter: `def spis(owoce):
    ile = {}
    for owoc in owoce:
        ile[owoc] = 1
    return ile`,
        hint: "Wywołanie ile.get(owoc, 0) zwróci dotychczasową liczbę lub zero dla nowej nazwy. Zwiększ tę wartość o jeden.",
        exampleSolution: `def spis(owoce):
    ile = {}
    for owoc in owoce:
        n = ile.get(owoc, 0)
        ile[owoc] = n + 1
    return ile`,
        checks: [
          { label: "Pusty kosz", expression: "spis([])", expected: "{}" },
          { label: "Trzy figi", expression: "spis(['figa', 'figa', 'figa'])", expected: "{'figa': 3}" },
          // Dictionary equality accepts any insertion order.
          { label: "Dwa rodzaje owoców", expression: "spis(['kiwi', 'figa', 'kiwi']) == {'kiwi': 2, 'figa': 1}", expected: "True" },
          { label: "Inne nazwy", expression: "spis(['śliwka', 'pigwa']) == {'pigwa': 1, 'śliwka': 1}", expected: "True" },
        ],
      },
    ],
  },
  {
    id: "oop",
    name: "Żółw Archiwista",
    icon: "🐢",
    story: "Żółw przechowuje trasy w żywych księgach. Otwórz księgę i odczytaj z atlasu drogę na szczyt.",
    phases: [
      {
        title: "Zakładka",
        prompt: "W klasie Tom zapisz numer strony startowej w self.nr. Metoda dalej() ma przesunąć zakładkę o jedną stronę i zwrócić nowy numer.",
        starter: `class Tom:
    def __init__(self, nr):
        self.nr = 1

    def dalej(self):
        return self.nr`,
        hint: "Każdy tom ma własną zakładkę. Zaktualizuj pole self.nr przed zwróceniem wartości.",
        exampleSolution: `class Tom:
    def __init__(self, nr):
        self.nr = nr

    def dalej(self):
        self.nr += 1
        return self.nr`,
        checks: [
          { label: "Strona początkowa", expression: "Tom(8).nr", expected: "8" },
          { label: "Pierwszy krok", expression: "Tom(3).dalej()", expected: "4" },
          { label: "Dwa kroki w tym samym tomie", expression: "(lambda t: (t.dalej(), t.dalej(), t.nr))(Tom(5))", expected: "(6, 7, 7)" },
        ],
      },
      {
        title: "Żywy atlas",
        prompt: "Utwórz Atlas jako podklasę klasy Tom. Odziedzicz numer strony i nadpisz opis(), aby dla strony 7 zwracał „Mapa 7”. Zachowaj działanie klasy Tom.",
        starter: `class Tom:
    def __init__(self, nr):
        self.nr = nr

    def opis(self):
        return f"Tom {self.nr}"

class Atlas:
    pass`,
        hint: "Umieść nazwę klasy bazowej w nawiasach po Atlas. Wystarczy napisać własną metodę opis(self).",
        exampleSolution: `class Tom:
    def __init__(self, nr):
        self.nr = nr

    def opis(self):
        return f"Tom {self.nr}"

class Atlas(Tom):
    def opis(self):
        return f"Mapa {self.nr}"`,
        checks: [
          { label: "Dziedziczenie", expression: "issubclass(Atlas, Tom)", expected: "True" },
          { label: "Numer z klasy bazowej", expression: "Atlas(2).nr", expected: "2" },
          { label: "Mapa szczytu", expression: "Atlas(7).opis()", expected: "'Mapa 7'" },
          { label: "Mapa doliny", expression: "Atlas(19).opis()", expected: "'Mapa 19'" },
          { label: "Zwykły tom", expression: "Tom(5).opis()", expected: "'Tom 5'" },
        ],
      },
    ],
  },
  {
    id: "loops-advanced",
    name: "Smok Zorzy",
    icon: "🐉",
    story: "Smok czuwa nad ostatnią nocą zimy. Obudź słońce, zanim zniknie zorza.",
    phases: [
      {
        title: "Pobudka",
        prompt: "Funkcja pobudka(echa) ma sumować siłę kolejnych ech. Zwróć liczbę ech potrzebną, by osiągnąć co najmniej 10. Jeśli zabraknie ech, zwróć 0.",
        starter: `def pobudka(echa):
    moc = 0
    i = 0
    while i < len(echa):
        moc += echa[i]
        i += 1
    return i`,
        hint: "Gdy moc osiągnie próg, od razu zakończ funkcję przez return. Osobno obsłuż wyjście z pętli bez sukcesu.",
        exampleSolution: `def pobudka(echa):
    moc = 0
    i = 0
    while i < len(echa):
        moc += echa[i]
        i += 1
        if moc >= 10:
            return i
    return 0`,
        checks: [
          { label: "Próg przed końcem", expression: "pobudka([4, 6, 8])", expected: "2" },
          { label: "Jedno silne echo", expression: "pobudka([14, 3])", expected: "1" },
          { label: "Słabe echa", expression: "pobudka([1, 3, 5])", expected: "0" },
          { label: "Ostatnie echo", expression: "pobudka([0, 2, 9])", expected: "3" },
          { label: "Cisza", expression: "pobudka([])", expected: "0" },
        ],
      },
      {
        title: "Pieśń świtu",
        prompt: "Napisz piesn(slowa). Każde słowo oczyść ze skrajnych spacji i zamień na wielkie litery. Pomijaj puste słowa. Zwróć słowa w tej samej kolejności jako listę. Zatrzymaj się przed pierwszym słowem, które po zmianach brzmi „NOC”.",
        starter: `def piesn(slowa):
    wers = []
    for s in slowa:
        wers.append(s)
    return wers`,
        hint: "Najpierw użyj strip() i upper(). Przy słowie NOC zwróć dotychczasowy wers. W pozostałych przypadkach dopisz tylko niepuste słowa.",
        exampleSolution: `def piesn(slowa):
    wers = []
    for s in slowa:
        s = s.strip().upper()
        if s == "NOC":
            return wers
        if s != "":
            wers.append(s)
    return wers`,
        checks: [
          { label: "Pierwszy promień", expression: "piesn([' świt ', 'i', 'Słońce'])", expected: "['ŚWIT', 'I', 'SŁOŃCE']" },
          { label: "Pauzy i powtórki", expression: "piesn(['la', '', '  ', 'La'])", expected: "['LA', 'LA']" },
          { label: "Koniec pieśni", expression: "piesn([' Hej ', ' noC ', 'dalej'])", expected: "['HEJ']" },
          { label: "Noc od początku", expression: "piesn(['NOC', 'echo'])", expected: "[]" },
          { label: "Pusta pieśń", expression: "piesn([])", expected: "[]" },
        ],
      },
    ],
  },
];
