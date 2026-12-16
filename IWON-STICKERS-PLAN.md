# Iwon Nail Display — plan zmian: naklejki i zasady zamówień

**Branch:** `stickers`  
**Status:** etap 7 — testy całościowe zakończone lokalnie; 663/663 testów poprawnych, build i TypeScript poprawne. Oczekuje na odbiór użytkownika. Bez publikacji.  
**Źródło wymagań:** wiadomość klientki oraz dostarczone zestawienia numeracji.

## Instrukcja dla Codexa

1. Najpierw przeczytaj cały dokument, instrukcje repozytorium i przeanalizuj istniejący kod.
2. Przy pierwszym podejściu wykonaj **wyłącznie etap 0**. Niczego nie implementuj, nie modyfikuj plików (także tego dokumentu), nie instaluj zależności i nie twórz commitów. Zwróć wyniki analizy w odpowiedzi i poczekaj na polecenie.
3. Po otrzymaniu zgody realizuj tylko wskazany etap, po kolei. Nie przechodź samodzielnie do kolejnego etapu ani nie publikuj zmian na produkcji.
4. Zachowuj istniejącą architekturę, konwencje, tłumaczenia i design. Unikaj niepotrzebnego refaktoringu. Nie ruszaj niezwiązanych zmian użytkownika.
5. Przy niejasnych wymaganiach biznesowych zatrzymaj się i poproś o decyzję. Nie implementuj wariantu roboczego jako ostatecznego bez potwierdzenia.
6. Po każdym zatwierdzonym i zrealizowanym etapie uruchom adekwatne testy, odznaczaj zadania jako `[x]` **dopiero po weryfikacji**, aktualizuj dziennik postępu i podaj zwięzłe podsumowanie: zmiany, zmodyfikowane pliki, testy, ograniczenia i następny krok. Nie odhaczaj zadań pominiętych, niezweryfikowanych lub zablokowanych.
7. Nie commituj, nie pushuj ani nie wdrażaj bez wyraźnej instrukcji użytkownika.

---

## Wymagania biznesowe

### Nowe produkty (proponowana struktura)

Zachowujemy szablon istniejących kart produktowych. Naklejki sprzedajemy osobno, a klient sam wybiera numerację. Ceny poniżej są cenami brutto dla dostaw do Niemiec; sposób zapisu cen i naliczania VAT ma być zgodny z aktualną architekturą sklepu.

| Produkt                                               | Warianty | Zawartość                        | Cena brutto |
| ----------------------------------------------------- | -------: | -------------------------------- | ----------: |
| Aufkleber-Streifen für IND-Kunststoffleiste           |       15 | 24 naklejki, 12 numerów w parach |      2,50 € |
| Aufkleber-Streifen für IND-Rahmen- und Schrankdisplay |       20 | 30 naklejek, 15 numerów w parach |      3,20 € |

#### Listwa plastikowa — IND Kunststoffleiste

Kompatybilna z IND Nägel (Natur) i IND Transparente Nägel. Każdy zakres obejmuje po dwie naklejki z każdym z 12 numerów.

| Seria | Zakres  |
| ----- | ------- |
| A     | A01–A12 |
| B     | B01–B12 |
| C     | C01–C12 |
| D     | D01–D12 |
| E     | E01–E12 |
| F     | F01–F12 |
| G     | G01–G12 |
| H     | H01–H12 |
| I     | I01–I12 |
| J     | J01–J12 |
| K     | K01–K12 |
| L     | L01–L12 |
| M     | M01–M12 |
| N     | N01–N12 |
| S     | S01–S12 |

Nie dodawać serii O, P, Q ani R — nie ma ich w dostarczonym materiale.

#### Ramka i szafka — IND Rahmendisplay / IND Schrankdisplay

Kompatybilne z IND Magnetische Nägel. Każdy zakres obejmuje po dwie naklejki z każdym z 15 numerów.

| Seria A | Seria B | Seria C | Seria D |
| ------- | ------- | ------- | ------- |
| A01–A15 | B01–B15 | C01–C15 | D01–D15 |
| A16–A30 | B16–B30 | C16–C30 | D16–D30 |
| A31–A45 | B31–B45 | C31–C45 | —       |
| A46–A60 | B46–B60 | C46–C60 | —       |
| A61–A75 | B61–B75 | C61–C75 | —       |
| A76–A90 | B76–B90 | C76–C90 | —       |

### Modyfikacja istniejących produktów

| Produkt                | Dotychczas brutto | Nowa cena regularna brutto | Świąteczna cena brutto (-30%) | Nowa zawartość             |
| ---------------------- | ----------------: | -------------------------: | ----------------------------: | -------------------------- |
| IND Magnetische Nägel  |           14,28 € |                    11,08 € |                        7,76 € | 10 wzorników, bez naklejek |
| IND Nägel (Natur)      |            8,57 € |                     6,07 € |                        4,25 € | 12 wzorników, bez naklejek |
| IND Transparente Nägel |            8,57 € |                     6,07 € |                        4,25 € | 12 wzorników, bez naklejek |

- IND Rahmen Display: **bez zmian**, z 30 magnetycznymi wzornikami i 60 naklejkami.
- IND Schrank Display: **bez zmian**, z 30 magnetycznymi wzornikami i 60 naklejkami.
- IND Kunststoffleiste (gotowy zestaw): **bez zmian**
- Nie rozciągać promocji świątecznej na naklejki bez ustalenia zasad.

### Koszyk i wysyłka

- Minimalna wartość zamówienia: **15,00 € brutto bez wysyłki**.
- Rekomendowany sposób liczenia: suma wartości produktów po rabatach, przed wysyłką
- Potwierdzenie etapu 6: liczy się faktyczna wartość produktów z VAT właściwym dla dostawy, a przy potwierdzonym zwolnieniu z VAT wartość bez tego podatku. Przykład: 13,66 EUR po zwolnieniu nie spełnia minimum, nawet jeśli referencyjna cena brutto DE wynosi 16,26 EUR.
- Korekta użytkownika: pierwszy ekran koszyka wymaga minimum 15 EUR według cen brutto DE po rabatach, bez dostawy. Poniżej pokazuje pasek i brakującą kwotę, a od 15 EUR ukrywa cały komunikat oraz odblokowuje formularz. Formularz ponownie sprawdza faktyczną wartość po wyborze kraju/VAT i blokuje wysłanie, jeśli spadnie ona poniżej minimum.
- Pierwszy ekran koszyka prezentuje ceny pozycji, ceny przekreślone, oszczędności i sumę brutto z niemieckim VAT 19%. Ceny źródłowe pozostają netto; formularz nadal wycenia według kraju dostawy i ewentualnego zwolnienia z VAT.
- Klient ma widzieć aktualną kwotę brakującą do minimum; od dokładnie 15,00 € warunek jest spełniony.
- Zablokować finalizację zamówienia, również po stronie serwera, nie tylko przez UI.
- Nie zmieniać dotychczasowych zasad wysyłki: w Niemczech darmowa dostawa od 50 €.
- Zaktualizować odpowiednie informacje o zakupach, wysyłce i FAQ w obsługiwanych językach.

---

## Etap 0 — analiza repozytorium (TYLKO ODCZYT)

- [ ] Zapoznać się z instrukcjami repozytorium, strukturą katalogów i aktualnym stanem brancha.
- [ ] Zidentyfikować źródło danych produktów, ceny, model SKU i ewentualne warianty.
- [ ] Zidentyfikować routing, karty produktowe, listę produktów, tłumaczenia, SEO i powiązane komponenty.
- [ ] Przeanalizować koszyk, tożsamość pozycji, limity, trwałość stanu, checkout i walidację po stronie serwera.
- [ ] Sprawdzić mechanizm promocji, VAT, wysyłki i płatności oraz przepływ danych do zamówień i powiadomień.
- [ ] Wskazać konkretne pliki/moduły, potencjalne migracje, ryzyka oraz proponowaną kolejność zmian.
- [ ] Przedstawić wyniki w odpowiedzi i poczekać na zgodę (na tym etapie nie edytować checklisty).

**Kryterium ukończenia:** użytkownik otrzymuje konkretną mapę istniejących rozwiązań i plan wdrożenia oparty na kodzie, bez żadnych zmian.

## Etap 1 — potwierdzenie decyzji i model wariantów

- [ ] Ustalić model danych, stabilne identyfikatory/SKU wariantów, dostępność i ewentualną gospodarkę magazynową zgodnie z analizą.
- [ ] Po zatwierdzeniu rozszerzyć model/typy i dane wariantów tylko tam, gdzie jest to potrzebne; wykonać testy.

**Kryterium ukończenia:** dane rozróżniają produkty i każdy dostępny zakres; nie destabilizują produktów bez wariantów ani istniejących zamówień.

## Etap 2 — dodanie nowych produktów

- [x] Dodać zatwierdzoną liczbę produktów oraz wszystkie poprawne warianty i ceny.
- [x] Dodać nazwy, opisy, kompatybilność, zawartość zestawu, tłumaczenia i metadane w zgodzie z projektem.
- [x] Przygotować routing, widoczność w katalogu, linki oraz rekomendacje powiązanych produktów.
- [x] Użyć dostarczonych zdjęć/zasobów po potwierdzeniu; brakujących materiałów nie przedstawiać jako rzeczywistych zdjęć produktu.
- [x] Zweryfikować ceny regularne i ewentualne promocje zgodnie z istniejącym mechanizmem.

**Kryterium ukończenia:** nowe produkty mają poprawne strony, ceny, treści i komplet dostępnych zakresów.

## Etap 3 — wybór i podgląd numeracji na karcie produktu

- [x] Rozszerzyć istniejącą kartę produktu o reużywalny selektor (np. `StickerVariantSelector`), bez tworzenia odrębnego layoutu.
- [x] Zrealizować czytelny wybór wariantu: zgodnie z ustaleniami select z pełnymi zakresami dla obu produktów.
- [x] Wymagać jawnego wybrania poprawnej numeracji przed dodaniem do koszyka; wyświetlić pomocny stan i komunikat.
- [x] Decyzja użytkownika: bez tabelki podglądu numerów; pozostaje select i informacja o wybranym zakresie oraz liczbie naklejek.
- [x] Udostępnić wszystkie numeracje w selectcie; osobna tabela nie jest potrzebna i powielałaby informacje.
- [x] Zadbać o responsywność, klawiaturę, dostępność selekcji i istniejącą stylistykę.
- [x] Na katalogu i w rekomendacjach nie pozwalać na dodanie produktu wymagającego wariantu bez jego wyboru.

**Zależność domknięta w etapie 4:** selektor startuje bez wyboru, obsługuje tylko dostępne zakresy i pokazuje komunikat. Przycisk dodawania na stronie naklejek jest zablokowany do wyboru numeracji. Katalog i rekomendacje nadal mają tylko szczegóły. Koszyk z Meta może zawierać naklejki bez numeracji, ale nie przepuszcza ich do formularza; serwer odrzuca taki zakup kodem `VARIANT_REQUIRED`.

**Kryterium ukończenia:** np. wybór B01–B12 pokazuje zakres i informację o 24 naklejkach, bez tabelki podglądu; użytkownik nie może przypadkowo kupić nieokreślonej numeracji.

## Etap 4 — warianty w koszyku i zamówieniach

- [x] Uwzględnić wariant w tożsamości pozycji koszyka i przechowywaniu stanu.
- [x] Pozwolić dodać różne warianty tego samego produktu jako odrębne pozycje, a ponowne dodanie identycznego wariantu obsłużyć zgodnie z obecnym zachowaniem ilości.
- [x] Pokazywać wybrany zakres, ilość i cenę w koszyku oraz mailach zamówienia; zgodnie z korektą użytkownika formularz checkoutu pozostaje bez listy naklejek.
- [x] Zwalidować produkt, wariant, ilość i ceny na serwerze zgodnie z istniejącą architekturą; nie ufać cenom przesłanym przez klienta.
- [x] Przekazać numerację do systemu obsługi zamówień, powiadomień i integracji, aby klientka wiedziała, jaki pasek wysłać.
- [x] Zweryfikować, że produkty bez wariantów i dotychczasowe zamówienia nadal działają.

**Kryterium ukończenia:** dodanie A01–A12 i B01–B12 tworzy dwie rozróżnialne pozycje; zakresy nie giną po odświeżeniu ani przy finalizacji.

## Etap 5 — aktualizacja istniejących wzorników

- [x] Zaktualizować skład trzech produktów z samymi wzornikami oraz usunąć wzmianki o dołączonych naklejkach.
- [x] Wprowadzić zatwierdzone ceny, zgodnie z metodyką VAT i rabatów.
- [x] Sprawdzić ceny w katalogu, kartach, rekomendacjach, koszyku, checkout i danych przekazywanych do zamówień.
- [x] Zweryfikować tłumaczenia i zdjęcia/podglądy; nie uszkodzić opisów gotowych zestawów.
- [x] Nie zmieniać ramki ani szafki; listwę modyfikować tylko zgodnie z potwierdzoną decyzją.

**Kryterium ukończenia:** trzy produkty mają poprawny skład i ceny; zestawy ekspozycyjne pozostały zgodne z ustaleniami.

## Etap 6 — minimum zamówienia i informacje o wysyłce

- [x] Umieścić próg 15,00 € w jednym źródle konfiguracji, zgodnie z architekturą aplikacji.
- [x] Obliczać wartość kwalifikujących się produktów w sposób spójny z zatwierdzonymi regułami VAT/rabatów, bez wysyłki; unikać błędów zaokrągleń.
- [x] Wyświetlać dynamiczną informację o brakującej kwocie i blokować finalizację w UI.
- [x] Egzekwować próg po stronie serwera, zanim powstanie należność/zamówienie lub sesja płatności; przy powrocie do koszyka ponownie przeliczać wartości.
- [x] Zaktualizować FAQ i informacje o wysyłce/zamówieniach w odpowiednich wersjach językowych.
- [x] Zachować istniejące zasady i próg darmowej dostawy w Niemczech.
- [x] Sprawdzić przypadki 14,99 €, 15,00 €, 15,01 €, rabaty, zmianę ilości, dostawy i kraju; przy 49,99 € oraz 50,00 € zachować istniejące zasady darmowej wysyłki.

Przykład komunikatu DE: „Es fehlen noch 5,00 € bis zum Mindestbestellwert von 15,00 €.”

**Kryterium ukończenia:** żadne zamówienie poniżej obowiązującego minimum nie może zostać sfinalizowane; komunikat oraz wartości są spójne.

## Etap 7 — testy całościowe i odbiór

- [x] Uruchomić właściwe testy, lint, typecheck oraz build (zgodnie z projektem).
- [x] Sprawdzić ścieżkę od katalogu przez konfigurację wariantów po koszyk i testowy checkout, bez prawdziwych transakcji.
- [x] Sprawdzić produkty bez wariantów, poprawne ceny, rabaty, VAT oraz limity zamówień.
- [x] Sprawdzić wygląd na desktopie i mobile, dostępność i działanie wszystkich wersji językowych.
- [x] Zweryfikować metadane, linkowanie i brak regresji w istniejących produktach.
- [x] Przedstawić podsumowanie zmian, testów i ewentualnych ograniczeń; poczekać na odbiór.

**Odbiór:** testy techniczne zakończone; akceptacja użytkownika i decyzja o publikacji pozostają otwarte. Sprawdzenie klawiatury, etykiet i stanów kontrolek nie jest deklaracją pełnej zgodności WCAG ani testem rzeczywistym czytnikiem ekranu.

**Kryterium ukończenia:** spełnione wymagania, wyniki testów udokumentowane, brak nierozwiązanych problemów blokujących; użytkownik zatwierdza dalsze działania.

---

## Dziennik postępu

| Etap                    | Status       | Testy / uwagi      |
| ----------------------- | ------------ | ------------------ |
| 0 – analiza             | Zakończony w rozmowie | Bez edycji plików podczas analizy |
| 1 – decyzje i model     | Decyzje potwierdzone | Minimalny model i zakresy dodane jako zależność etapu 2 |
| 2 – produkty            | Zakończony lokalnie | Katalog DE/PL/EN, galerie, SEO, ceny i testy |
| 3 – selektor            | Zakończony lokalnie | Wymóg numeracji przy dodawaniu domknięty w etapie 4; bez tabelki podglądu |
| 4 – koszyk i zamówienia | Zakończony lokalnie | Jednorazowy wybór brakującego wariantu, scalanie, walidacja, maile i integracje; bez publikacji |
| 5 – istniejące produkty | Zakończony lokalnie | Ceny, skład DE/PL/EN, regresje checkoutu i feedu; bez publikacji |
| 6 – minimum zamówienia  | Wdrożone lokalnie | 660/663 testów, 3 wcześniejsze błędy adresu bez www; build i TypeScript poprawne; DE/PL/EN mobile/desktop |
| 7 – testy i odbiór      | Zweryfikowany lokalnie, oczekuje na odbiór | 663/663 testów; lint bez błędów; typecheck i build poprawne; 54 widoki katalogu, 9 pełnych ścieżek, dodatkowe widoki 768 px |

Po zatwierdzonych etapach dopisywać datę, zakres, zmienione pliki, wyniki testów i ewentualne blokery. Nie aktualizować checklisty bez weryfikacji.

### 2026-12-16 — etap 2

- Dodano produkty `ind-stickers-display` (ID 6, 2,10 EUR netto / 2,50 EUR brutto DE) i `ind-stickers-frame` (ID 7, 2,69 EUR netto / 3,20 EUR brutto DE), bez promocji. Zachowano ID i ceny dotychczasowych produktów.
- Jako niezbędną zależność etapu 2 dodano opcjonalne `Product.variants`: 15 zakresów do listwy i 20 do ramki/szafki. Każdy zakres ma stałe ID, SKU i ręczną flagę dostępności; wszystkie są dostępne, bez automatycznego odejmowania magazynu.
- Przyjęto zatwierdzoną wagę roboczą 5 g/opakowanie, niepokazywaną jako specyfikacja. Wagę należy potwierdzić przed publikacją produkcyjną.
- Galerie zgodnie z instrukcją: listwa — `frame-nails-4`, `display-nails`, `display-nails-2`, `display-nails-4` (czwarte zdjęcie dodane na życzenie); ramka/szafka — `frame-nails-3`, `frame-nails-4`, `frame-nails-2`, `cabinet-nails-2`. Opisy wyjaśniają, że ekspozytory i wzorniki nie są sprzedawane z naklejkami.
- Dodano treści i alty DE/PL/EN, metadane, OG z głównego zdjęcia, wpisy sitemap, linki w stopce i rekomendacje zgodnych produktów. Na stronach naklejek pominięto sekcję wymiarów.
- Zmienione moduły: `src/data/products.ts`, `src/data/seo.ts`, trzy pliki tłumaczeń, strona produktu, `ProductCard`, `MoreCard`, `FooterNav`, `checkout.ts`, `meta-checkout.ts`, `product-feed.ts` oraz odpowiednie testy katalogu, cen, feedu, Meta, reklamacji i zamówień.
- Etap pozostaje katalogowy: nowe karty mają tylko szczegóły, strony nie mają jeszcze dodawania do koszyka. Bezpiecznik serwera odrzuca zakup naklejek kodem `VARIANT_REQUIRED`. Do podłączenia selektora/koszyka naklejki nie są publikowane w feedzie ani jako oferta Product JSON-LD. Docelowo feed ma zawierać dwa produkty ogólne, nie 35 wariantów; import Meta będzie mógł wymagać wyboru zakresu w koszyku.
- Weryfikacja: build produkcyjny (68 stron) zakończony poprawnie; lint bez błędów, z istniejącym ostrzeżeniem o nieużywanym `Image` w `CompatibleProducts.tsx`. Pełny zestaw: 596/599 testów poprawnych; trzy istniejące testy stopki maila oczekują starego adresu bez `www`. Po dodaniu rekomendacji ponownie przeszło 60 testów katalogu, feedu, SEO, nawigacji i tłumaczeń.
- Kontrola przeglądarkowa: 12 widoków DE/PL/EN przy 390/1440 px oraz 18 dodatkowych kontroli przy 320/768/1440 px; zdjęcia załadowane, brak przycięcia nazw kart, błędów JavaScript i poziomego przewijania. Sprawdzono akordeony oraz odpowiedzi API wyceny: istniejący produkt 200, naklejki 422 `VARIANT_REQUIRED`. Bez wysyłania prawdziwych maili.
- Dodatkowo przeszło 12 kontroli nawigacji galerii i otwierania zawartości zestawu (DE/PL/EN, 390/1440 px). Końcowy build po zmianie rekomendacji także poprawny; podgląd lokalny na porcie 3001.
- Korekta na życzenie: rekomendacje zawsze obejmują cztery różne produkty, bez aktualnie oglądanego. Trzy zgodne produkty naklejek pozostają na początku, a czwarty dobierany jest z katalogu. Test regresyjny obejmuje wszystkie osiem stron produktów w DE/PL/EN; cały plik testów cen/katalogu: 30/30 poprawnych.
- Korekta animacji rekomendacji: opóźnienie wynika z pozycji karty, nie ID produktu, a czas animacji kart skrócono do 600 ms. Test kolejności dla wszystkich produktów w DE/PL/EN, 30/30 testów katalogu i lint poprawne; kolejność i czas potwierdzone w przeglądarce przy 390/1440 px na zwykłym produkcie i naklejkach.
- Bez commitów, pushowania i publikacji. Następny etap po zgodzie: selektor oraz podgląd numeracji (etap 3); obsługa wariantów w koszyku i mailach pozostaje etapem 4.

### 2026-12-16 — etap 3

- Dodano wspólny `src/components/products/StickerVariantSelector.tsx` i podłączono go wyłącznie na stronach naklejek w `app/[lng]/produkte/[slug]/page.tsx`. Pozostałe produkty zachowują dotychczasowe dodawanie do koszyka.
- Select korzysta bezpośrednio z zatwierdzonych danych: 15 zakresów do listwy i 20 do ramki/szafki. Startuje pusty, można wyczyścić wybór, a nieznane lub niedostępne warianty nie są wybierane. Zmiana produktu resetuje selektor.
- Podgląd schematyczny pokazuje dwie kopie każdego numeru: 24 naklejki dla listwy i 30 dla ramki/szafki. Puste miejsca i stała wysokość komunikatu zapobiegają przesuwaniu układu przy zmianie wyboru.
- Dodano etykiety, komunikat wyboru i nagłówek podglądu w trzech plikach tłumaczeń DE/PL/EN. Natywny select ma powiązaną etykietę i opis; zmiany zakresu i liczby naklejek są ogłaszane przez `role=status`, bez odczytywania całego podglądu.
- Testy: nowy `tests/sticker-variants.test.mjs` (12 testów, wszystkie 35 zakresów w trzech językach, wybór pusty/reset/nieznany/niedostępny) oraz dodatkowe asercje obecności selektora w `tests/product-pricing.test.mjs`. Zestaw obu plików: 42/42 poprawne. Pełny zestaw: 611/614; te same trzy istniejące błędy testów stopki maila oczekują starego adresu bez `www`.
- Weryfikacja przeglądarkowa: 24 widoki (DE/PL/EN, oba produkty, 320/390/768/1440 px), 420 wyborów zakresów. Potwierdzono poprawne pary numerów, reset, klawiaturę i utrzymanie focusu, stałe wymiary podglądu i komunikatu, brak poziomego przewijania i błędów JavaScript oraz brak zapisów do koszyka. Obejrzano zrzuty mobile i desktop. Bez prawdziwych zamówień ani maili.
- Lint: bez błędów, jedno wcześniejsze ostrzeżenie `Image` w `CompatibleProducts.tsx`. Build produkcyjny i kontrola TypeScript poprawne, 68 stron.
- Nie zmieniano cen, koszyka, checkoutu, maili, płatności, feedu ani minimum zamówienia. Zakup naklejek nadal zablokowany do etapu 4. Bez commitów, pushowania i publikacji; podgląd lokalny na porcie 3001.
- Korekta na życzenie: usunięto tabelkę podglądu i jej nagłówek we wszystkich językach wraz z nieużywaną logiką i tłumaczeniami. Select oraz komunikat o zakresie i liczbie naklejek pozostały. Zaktualizowane testy selektora i katalogu: 42/42 poprawne.

### 2026-12-16 — etap 4

- Koszyk rozpoznaje pozycję jako produkt + `variantId` (np. `6:a01-a12`). Różne zakresy tworzą osobne pozycje, identyczne sumują ilości. Zwiększanie, zmniejszanie i usuwanie dotyczy tylko danego zakresu. Zmiana numeracji na już obecną scala pozycje; przekroczenie limitu 10 000 sztuk nie usuwa ani nie zmienia istniejących pozycji.
- `variantId` jest opcjonalnym polem w istniejącym zapisie `sessionStorage`; stare koszyki produktów bez wariantów nie wymagają migracji. Naklejki bez numeracji (np. z Meta) można skonfigurować w koszyku. Brak lub niedostępność zakresu blokuje przejście do formularza. Wyczyszczenie numeracji ponownie włącza blokadę.
- Selektor jest kontrolowany i współdzielony przez stronę produktu oraz koszyk. Dodawanie na stronie wymaga dostępnego wariantu. W checkout pokazujemy zakres i ilość naklejek; w obu mailach również wariantowe SKU. Właściciel otrzymuje wszystkie informacje po niemiecku, klient w języku zamówienia. Nie przywracano usuniętej tabelki podglądu.
- API wyceny i zamówień sprawdza produkt, dostępność, zgodność wariantu z produktem, dodatnie ilości i ich limit oraz unikalność par produkt/wariant. Limit liczby pozycji uwzględnia wszystkie 41 kombinacji. Ceny, rabaty, VAT i wagę nadal ustala katalog i dotychczasowy kalkulator po stronie serwera; dodatkowe pola cen/SKU nie są przyjmowane od klienta.
- W feedzie udostępniono dwa ogólne produkty `ind-stickers-display` i `ind-stickers-frame`, bez 35 osobnych wariantów. Włączono Product JSON-LD na ich stronach. Import Meta pozostawia numerację pustą i zachowuje wskazane ilości; ponowne wejście zastępuje koszyk bez dublowania. Kupony nadal nie są obsługiwane. Testy obejmują zgodność cen feedu, JSON-LD i checkoutu dla wszystkich zakresów.
- Zmienione pliki funkcjonalne: `src/components/stores/CartStore.ts`, `src/lib/cart-item.ts`, `src/data/products.ts` (formatter zakresu, bez zmian cen), `src/lib/checkout.ts`, `StickerVariantSelector.tsx`, `AddToCard.tsx`, `CartProduct.tsx`, `CartModal.tsx`, `OrderForm.tsx`, strona produktu, `app/api/order/route.ts`, `src/lib/meta-checkout.ts`, `src/lib/product-feed.ts` oraz trzy pliki tłumaczeń błędów DE/PL/EN.
- Testy: dodano `tests/cart-variants.test.mjs` i rozszerzono testy zamówień, Meta, feedu, cen/katalogu i selektora. Pełny zestaw: 635/638 poprawnych; pozostały wyłącznie trzy wcześniejsze testy stopki maila oczekujące adresu bez `www`. Nowe testy maili korzystają wyłącznie z atrap Resend. Dane testowe wysyłki otrzymały flagę dostępności wymaganą przez walidację.
- Build produkcyjny (68 stron) i TypeScript poprawne. Lint bez błędów, z jednym wcześniejszym ostrzeżeniem o `Image` w `CompatibleProducts.tsx`.
- Kontrola Playwright: 9 pełnych ścieżek (DE/PL/EN przy 320/390/1440 px): dodawanie różnych zakresów i powtórne dodanie, ilości, zmiana/scalanie, rzeczywiste API wyceny, formularz, testowe zatwierdzenie z przechwyceniem `/api/order`, czyszczenie koszyka, import Meta, blokada bez numeracji, wybór i reset, zachowanie danych po zmianie strony oraz ponowne wejście bez duplikatów. Brak błędów JavaScript i poziomego przewijania. Obejrzano widoki koszyka; dodatkowo oba maile przy 320/500/900 px bez poziomego przewijania. Nie wysyłano prawdziwych maili ani zamówień.
- Nie zmieniano cen istniejących wzorników, rabatów naklejek, naliczania VAT i dostawy, progu darmowej wysyłki, płatności ani magazynu. Minimum zamówienia pozostaje na etap 6, nowe ceny na etap 5. Waga naklejek nadal roboczo 5 g. Bez commitów, pushowania i publikacji; podgląd lokalny na porcie 3001. Następny etap dopiero po zgodzie użytkownika.
- Korekta na życzenie: po wybraniu numeracji w koszyku nie ma selecta ani dodatkowej sekcji. Zakres widnieje jako tekst pod nazwą produktu, a układ pozycji pozostaje taki jak dla zwykłych produktów. Select jest dostępny wyłącznie przy brakującym lub nieprawidłowym/niedostępnym wariancie (typowo import Meta), znika po poprawnym wyborze i zapisuje numerację w istniejącym stanie koszyka. Dodanie z normalnej strony produktu wymaga wcześniejszego wyboru i nie pokazuje selecta w koszyku. Scalanie identycznych zakresów, płatności i maile bez zmian.
- Weryfikacja korekty: 46/46 testów katalogu/koszyka, w tym wszystkie 35 zakresów w DE/PL/EN; lint zmienionych plików i TypeScript poprawne. Playwright: 6 ścieżek (DE/PL/EN, 320/1440 px), select znika kolejno po każdym wyborze, numeracja pozostaje po zmianie strony i odświeżeniu, ilości nadal działają, brak błędów JavaScript i poziomego przewijania. Zmienione: `CartProduct.tsx`, `tests/product-pricing.test.mjs` i ten plan. Bez prawdziwych zamówień ani publikacji.
- Kolejna korekta na życzenie: usunięto listę naklejek/numeracji z formularza zamówienia (`OrderForm.tsx`) i nieużywany import. Zakresy pozostają w danych wysyłanego zamówienia, koszyku i mailach. Dodano regresję porównującą identyczny widok formularza dla zwykłego koszyka i naklejek w DE/PL/EN; `tests/order-consent.test.mjs`: 9/9 poprawnych, lint zmienionych plików poprawny. Bez zmian płatności i publikacji.
- Korekta odstępów na życzenie: w `StickerVariantSelector.tsx` usunięto rezerwację 60 px wysokości komunikatu i zmniejszono dolny margines do 16 px. Ilość oraz przycisk dodawania są bliżej numeracji; pozostałych produktów nie zmieniano. 45/45 testów selektora/katalogu i lint poprawne. Playwright: oba produkty w DE/PL/EN przy 320/1440 px, 12 widoków; odstęp pod komunikatem wynosi 16 px przed i po wyborze zakresu, bez poziomego przewijania. Bez publikacji.

### 2026-12-16 — etap 5

- Zmieniono wyłącznie trzy ceny netto w `src/data/products.ts`: IND Nägel (Natur) i Transparent — 5,10 EUR, Magnetische — 9,31 EUR. Zachowano rabat 30%, zaokrąglanie do centów oraz VAT DE 19%. Ceny regularne brutto DE: 6,07 / 11,08 / 6,07 EUR; promocyjne: 4,25 / 7,76 / 4,25 EUR.
- Skład był poprawiony wcześniej; potwierdzono go testami i na stronach DE/PL/EN: naturalne i transparentne po 12 paznokci, magnetyczne 10, bez naklejek w zawartości. Nie przerabiano ponownie tekstów. Ramka i szafka zachowują 30 magnetycznych paznokci i 60 naklejek; gotowa listwa zachowuje swój skład i cenę. Ceny obu produktów naklejek oraz ich brak rabatu bez zmian.
- Nie zmieniano mechanizmu naliczania cen. Katalog, karty produktu, rekomendacje, koszyk, quote/order API, maile, Product JSON-LD i feed Meta/Google korzystają z nowego katalogu. Zapisana stara cena pozycji koszyka nie jest źródłem należności. Próba zatwierdzenia starej kwoty dla każdego z trzech produktów zwraca `QUOTE_CHANGED` przed wysyłaniem maili.
- Zaktualizowano oczekiwane ceny i kwoty w `tests/product-pricing.test.mjs`, `tests/product-feed.test.mjs`, `tests/meta-checkout.test.mjs` i `tests/order.test.mjs`. Dodano sześć testów API: wycena i obie wiadomości w DE/PL/EN oraz odrzucanie trzech starych kwot. Dla jednego opakowania każdego z trzech produktów: 13,66 EUR netto, 2,60 EUR VAT produktów, 4,90 EUR dostawa, 21,16 EUR do zapłaty. Testy obejmują również obecną kwotę w linku PayPal, bez zmian jego mechanizmu.
- Pełny zestaw: 648/651 testów poprawnych; pozostały tylko trzy wcześniejsze błędy testów stopki maila oczekujące adresu bez `www`. Build produkcyjny (68 stron) i TypeScript poprawne. Lint bez błędów; jedno wcześniejsze ostrzeżenie o nieużywanym `Image` w `CompatibleProducts.tsx`.
- Playwright: 18 stron produktów, 6 katalogów i 6 checkoutów w DE/PL/EN przy 390/1440 px. Sprawdzono przekreślone ceny regularne i promocyjne, JSON-LD, załadowanie galerii, otwarcie zawartości zestawu, import Meta, aktualne ceny netto w koszyku oraz rzeczywiste API wyceny dla DE/PL/QA. Potwierdzono brak dodatkowej listy naklejek w formularzu, błędów JavaScript i poziomego przewijania. Publiczny feed zawiera poprawne `price` i `sale_price` dla wszystkich trzech produktów. Niemcy: 11 opakowań naturalnych (46,75 EUR brutto) nadal ma płatną dostawę, 12 (51,00 EUR) darmową.
- Obejrzano wszystkie 12 zdjęć trzech galerii i zachowano istniejące pliki, kolejność oraz alty. Uwaga przed publikacją: na części zdjęć naturalnych paznokci widać naklejoną numerację jako przykład użycia; fotografie nie były retuszowane. Opis zawartości nie obejmuje naklejek.
- Bez zmian designu, płatności, zasad VAT, stawek dostawy, wag, identyfikatorów, wariantów i magazynu; bez prawdziwych maili i zamówień, commitów, pushowania ani publikacji. Podgląd lokalny na porcie 3001. Minimum zamówienia 15 EUR pozostaje osobnym etapem 6 do wdrożenia po zgodzie.

### 2026-12-16 — etap 6

- Korekta wyglądu formularza na życzenie: przycisk „Złóż zamówienie” ma ten sam szary wygląd, hover i kursor co zablokowany przycisk koszyka. Dotychczasowy warunek `disabled` i blokada submit bez zmian: VAT 0% blokuje zamówienie tylko wtedy, gdy rzeczywista wartość produktów spadnie poniżej minimum. 12/12 testów formularza poprawnych. Playwright przy 390/1440 px potwierdził szary przycisk przy rzeczywistym eksporcie z VAT 0% oraz kontrolowanej atrapie wyceny zwolnienia VIES, brak wysłania zamówienia poniżej minimum i powrót do aktywnego fioletowego stanu po przywróceniu VAT. Obejrzano widok mobile; bez prawdziwych zamówień, zapytań VIES, maili i publikacji.
- Korekta wyglądu na życzenie: wyłącznie przycisk przejścia z koszyka do formularza otrzymał szare tło i tekst oraz kursor `not-allowed` w stanie `disabled`, również przy najechaniu. Aktywny przycisk pozostaje fioletowy; blokady minimum, wagi i wariantu bez zmian. Test regresyjny koszyka poprawny. Playwright przy 390/1440 px potwierdził szary stan i hover poniżej minimum, fioletowy przy dokładnie 15 EUR i powrót do szarego po zmniejszeniu ilości. Obejrzano zrzut mobile; bez zamówień i publikacji.
- Ostatnia korekta treści na życzenie: z `checkout.minimumEstimate` usunięto dopisek w nawiasie o brutto DE, rabatach i dostawie we wszystkich trzech językach. Pozostaje sama brakująca kwota, bez zmiany naliczania cen, paska i blokad. Walidacja JSON, interpolacja DE/PL/EN i test blokady koszyka poprawne.
- Po potwierdzeniu użytkownika minimum obejmuje faktyczną wartość produktów po rabatach i z właściwym VAT, bez dostawy. Dla zweryfikowanej firmy z VAT 0% oraz eksportu liczy się kwota bez niemieckiego VAT, nie referencyjne brutto DE.
- `MINIMUM_ORDER_CENTS = 1500` i wspólna funkcja brakującej kwoty są w `src/lib/checkout.ts`. Nie zmieniano kalkulatora cen, rabatów, stawek VAT ani dostawy. Wycena nadal działa poniżej minimum, aby klient mógł zobaczyć kwotę i wybrać kraj. API zamówienia ponownie oblicza końcową wycenę, w tym VIES, i zwraca `MINIMUM_ORDER` (422) przed konfiguracją płatności, utworzeniem linku PayPal i wysyłaniem maili. Nieaktualna wycena nadal zwraca `QUOTE_CHANGED`.
- Pierwszy widok koszyka pokazuje zasadę minimum i dynamiczną, orientacyjną brakującą kwotę dla Niemiec. Przejście do formularza jest dozwolone, ponieważ dopiero tam wybiera się kraj i ewentualne zwolnienie z VAT; istniejące blokady wagi i numeracji pozostają. Finalny przycisk oraz handler submit blokują zamówienie poniżej minimum na podstawie aktualnej wyceny. Zmiana kraju, ilości i powrót do koszyka ponownie przeliczają brakującą kwotę. Zachowano dotychczasowe ładowanie bez skoku podsumowania i brak listy produktów w formularzu.
- Dodano lokalizowane komunikaty i błąd DE/PL/EN, pytanie o minimum w istniejącym FAQ oraz informację na stronie Versand & Zahlung. Kwota w treści pochodzi z konfiguracji, nie osobnych progów w tłumaczeniach. Usunięto wyłącznie stary dopisek o minimum 10 sztuk z opisu i SEO paznokci magnetycznych; skład opakowania 10 sztuk bez zmian.
- Zmienione pliki funkcjonalne tego etapu: `src/lib/checkout.ts`, `app/api/order/route.ts`, `CartModal.tsx`, `OrderForm.tsx`, `FaqSection.tsx`, `app/[lng]/versand-zahlung/page.tsx`, trzy pliki tłumaczeń oraz `src/data/seo.ts`. Testy: `tests/order.test.mjs`, `tests/order-consent.test.mjs`, `tests/shipping-page.test.mjs`. Zaktualizowano małe koszyki testowe tam, gdzie celem jest wysyłanie wiadomości; poniżej minimum wycena nadal jest sprawdzana, ale zamówienie nie wysyła maili.
- Testy obejmują granice 14,99 / 15,00 / 15,01 EUR (również zaokrąglanie VAT DE), rabaty, nieuwzględnianie dostawy mimo sumy do zapłaty powyżej 15 EUR, minimum przed konfiguracją płatności, zmianę kraju, potwierdzone zwolnienie z VAT, zwiększanie i zmniejszanie ilości, usunięcie produktu oraz ponowne zamówienie z zapisanego koszyka. Dotychczasowe testy 49,99 / 50,00 EUR dla darmowej dostawy DE nadal przechodzą.
- Pełny zestaw: 660/663 testów poprawnych. Pozostają te same trzy wcześniejsze testy stopki maila oczekujące adresu bez `www`, niezwiązane z minimum. Build produkcyjny (68 stron) i TypeScript poprawne. Lint bez błędów, jedno wcześniejsze ostrzeżenie o nieużywanym `Image` w `CompatibleProducts.tsx`.
- Playwright: 6 pełnych ścieżek DE/PL/EN przy 390/1440 px, import Meta, jednorazowy wybór numeracji, minimum poniżej i dokładnie na 15 EUR, dynamiczne zmiany ilości, rzeczywiste API wyceny DE/QA/PL oraz kontrolowana atrapa wyceny VIES. Potwierdzono blokadę także przy programowym `requestSubmit`, odblokowanie po spełnieniu minimum, testowy submit i czyszczenie koszyka, informację na stronie wysyłki i FAQ. Obejrzano zrzuty mobile koszyka i formularza; brak poziomego przewijania i błędów JavaScript. API zamówień było przechwytywane, testy serwera korzystają z atrap Resend/VIES: bez rzeczywistych zamówień, maili ani zapytań do VIES w tej weryfikacji.
- Nie zmieniano designu istniejących elementów, feedu, magazynu, płatności ani progu darmowej dostawy DE 50 EUR. Bez commitów, pushowania i publikacji. Podgląd: `http://localhost:3001/pl/produkte`. Etap 7 pozostaje osobnym zadaniem do rozpoczęcia po zgodzie.
- Korekta na życzenie: `CartModal.tsx` blokuje teraz przejście do formularza również poniżej 15 EUR brutto DE po rabatach, bez wysyłki. Długi stały komunikat zastąpiono krótką informacją o minimum, brakującą kwotą i dostępnym paskiem postępu w istniejących kolorach. Cała informacja i pasek znikają od dokładnie 15 EUR; zmniejszenie ilości ponownie je pokazuje i blokuje przycisk. W formularzu pozostawiono ponowną kontrolę minimum według właściwego VAT oraz blokadę wysyłki na kliencie i serwerze. Ta korekta zastępuje wcześniejszą decyzję o dozwolonym przejściu z małego koszyka do wyboru kraju.
- Weryfikacja korekty: zmieniono `CartModal.tsx`, trzy tłumaczenia komunikatu koszyka i test regresyjny w `tests/order.test.mjs`. 9/9 ukierunkowanych testów minimum poprawnych; cały zestaw 660/663, te same trzy wcześniejsze oczekiwania adresu bez `www`. Lint bez błędów (wcześniejsze ostrzeżenie o `Image`), build i TypeScript poprawne. Playwright: DE/PL/EN przy 390/1440 px, 6 ścieżek z importem Meta i wyborem numeracji, aktualizacją paska po zmianie ilości, blokadą poniżej minimum, ukryciem komunikatu i odblokowaniem dokładnie przy 15 EUR, powrotem do koszyka oraz ponowną blokadą formularza po zmianie VAT. Programowy submit poniżej minimum nie wysłał żadnego żądania zamówienia. Brak błędów JavaScript i poziomego przewijania, obejrzano zrzut mobile; bez rzeczywistych zamówień, maili i publikacji.
- Kolejna korekta na życzenie: pierwszy widok koszyka pokazuje teraz brutto DE 19%, również dla cen regularnych, promocyjnych i oszczędności. `CartProduct.tsx` i `CartModal.tsx` korzystają z istniejącego `getGermanGrossPrice`, zaokrąglając cenę jednostkową przed mnożeniem ilości, jak w wycenie DE i feedzie. Usunięto dopisek `+VAT`, dodano informację o zawartym podatku i lokalizowane etykiety brutto w DE/PL/EN. Podsumowanie i pasek minimum korzystają z tej samej sumy brutto; nie zmieniono zapisanych cen netto, katalogu, formularza, API zamówień, płatności ani sposobu naliczania VAT.
- Weryfikacja prezentacji brutto: zaktualizowano `tests/product-pricing.test.mjs` i `tests/meta-checkout.test.mjs`. 101/101 testów cen, Meta i formularza poprawnych, w tym wszystkie osiem produktów dla ilości 1/3/7, ignorowanie zapisanej ceny i poprawne ceny bez rabatu. Lint zmienionych plików, build produkcyjny (68 stron) i TypeScript poprawne. Playwright: 6 ścieżek DE/PL/EN przy 390/1440 px, ceny pozycji i suma z rabatem oraz przekreślona, oszczędności, zmiana ilości, rzeczywiste API wyceny DE/PL i zgodność ceny brutto z wyceną bez podwójnego VAT, a także naklejki i pasek minimum. Brak błędów JavaScript i poziomego przewijania; obejrzano zrzut mobile. Bez rzeczywistych zamówień, maili i publikacji.

### 2026-12-16 — etap 7

- Przejrzano bieżący katalog, warianty, koszyk, dodawanie produktów, dane SEO i feed, zachowując istniejące zmiany na branchu `stickers`. Nie znaleziono nowych błędów blokujących w zweryfikowanych scenariuszach. Kod funkcjonalny aplikacji, design i treści produktów nie były zmieniane w tym etapie.
- Początkowy pełny zestaw powtórzył trzy znane wcześniej błędy testów stopki maila. W `tests/order.test.mjs` poprawiono wyłącznie oczekiwany adres firmy z wersji bez `www` na skonfigurowane `https://www.iwonnaildisplay.de/`. Pozostałe warunki testu zachowano, nie zmieniano wiadomości ani domeny aplikacji. Ponowny `npm test`: **663/663 poprawnych, 0 błędów**.
- `npm run lint`: 0 błędów, jedno wcześniejsze ostrzeżenie o nieużywanym `Image` w `CompatibleProducts.tsx` (bez niezwiązanego porządkowania). `npx tsc --noEmit`: poprawny. `npm run build`: poprawny, 68 stron; `git diff --check`: bez błędów białych znaków. Ostrzeżenia Node o `module.register()` nie blokują budowania.
- Playwright / Edge: **54 widoki** katalogu i wszystkich ośmiu stron produktów w DE/PL/EN przy 320/1440 px. Potwierdzono poprawne ceny promocyjne i regularne, brak bezpośredniego dodawania naklejek w katalogu, po cztery rekomendacje, 15/20 zakresów numeracji, pusty wybór startowy i blokadę dodawania, wybór klawiaturą i utrzymanie focusu, brak wymiarów i tabeli numeracji przy naklejkach. Galerie i ich źródłowe obrazy oraz obrazy OG są dostępne, brak błędów JavaScript i poziomego przewijania. Dodatkowo obejrzano zamknięte selektory i layout nowych produktów przy 320/768/1440 px oraz formularz przy 320 px.
- Dla wszystkich 24 stron produkt/język sprawdzono canonical, hreflang DE/PL/EN, opis metadanych, pojedynczy H1 oraz `Product/Offer`: właściwe SKU, bieżąca cena brutto DE, `InStock` i `NewCondition`. Lokalny feed zawiera osiem produktów ogólnych z poprawnymi `price`/`sale_price` i linkami, bez 35 osobnych wariantów. Sitemap obejmuje wszystkie 24 adresy, robots jest dostępny. `/plx`, `/plx/produkte` i nieznany produkt zwracają 404. Jest to weryfikacja lokalnych danych, nie potwierdzenie importu przez konta Meta/Google ani zewnętrzny Rich Results Test.
- Playwright: **9 kompletnych ścieżek** DE/PL/EN przy 320/390/1440 px. Przejście z katalogu do konfiguracji, dodanie A01–A12 i B01–B12 jako osobnych pozycji oraz ponowne dodanie A01–A12 ze scaleniem ilości, zwykłe paznokcie i D16–D30 do ramki/szafki. Koszyk 14,95 EUR blokuje formularz, zwiększenie ilości do 19,20 EUR odblokowuje; przechowywanie numeracji i ilości po odświeżeniu poprawne. Sprawdzono pułapkę focusu Tab/Shift+Tab, Escape i przywracanie focusu do przycisku koszyka, etykiety pól oraz walidację e-maila i zgód. Brak błędów JavaScript i poziomego przewijania.
- W tych samych dziewięciu ścieżkach symulowano odpowiedź błędu 502 i ponowne zatwierdzenie zamówienia. Dane formularza i koszyk pozostają po błędzie, identyfikator zamówienia przy ponowieniu jest identyczny, payload zachowuje wszystkie numery i ilości, a po symulowanym sukcesie koszyk jest czyszczony. Zamówienia były przechwytywane przed serwerem; nie wysłano rzeczywistych maili.
- Import Meta zastępuje wcześniejszy koszyk, ponowne wejście nie dubluje ilości, brak numeracji blokuje dalsze przejście, a jednorazowy select znika po wyborze. Sprawdzono właściwe przeliczenia dla DE/PL/QA i zwolnienie z VAT z kontrolowanej atrapy wyceny VIES. Poniżej minimum przycisk formularza jest zablokowany i szary. Zaznaczenie firmy bez VAT ID nie uruchamia kolejnej wyceny. Bez rzeczywistych zapytań do VIES w tym teście.
- Bezpośrednie lokalne API wyceny potwierdziło płatną dostawę DE dla 11 opakowań paznokci i darmową dla 12, odrzucenie wagi powyżej 30 kg, brakującego lub niepoprawnego wariantu i nadmiernej ilości. Pełne testy serwera z atrapami Resend/VIES obejmują kwoty graniczne minimum 14,99/15,00/15,01, darmową dostawę 49,99/50,00, stawki VAT i wysyłkę, nieufanie cenom klienta, warianty i SKU w mailach, język właściciela DE i język klienta.
- Zmienione pliki tego etapu: wyłącznie `tests/order.test.mjs` (oczekiwany adres stopki) i ten plan. Zrzuty kontrolne znajdują się w ignorowanym `.next`. Pozostawiono wcześniejsze ograniczenia: waga naklejek **roboczo 5 g/opakowanie do potwierdzenia przed publikacją**; niektóre zdjęcia naturalnych paznokci pokazują naklejoną numerację jako przykład, bez retuszu zatwierdzonych materiałów. Dostarczalność prawdziwych maili i konfiguracja kont zewnętrznych nie były weryfikowane tym etapem.
- Bez commitów, pushowania i publikacji; aplikacja produkcyjna nie była wyłączana. Podgląd lokalny: `http://localhost:3001/pl/produkte`. Testy zakończone, czekamy na odbiór i dalsze instrukcje użytkownika.
