# BRON PARTS FINDER — wersja 1.0

## Co zawiera
- PWA instalowana z Chrome na Androidzie.
- Wyszukiwarka z przykładowym katalogiem demonstracyjnym.
- Skaner kodów przez aparat (jeśli Chrome obsługuje BarcodeDetector).
- Ręczne wpisywanie numeru części.
- Garaż pojazdów zapisywany lokalnie.
- Historia wyszukiwania.
- Asystent demonstracyjny z możliwością wpisania adresu własnego API.
- Eksport danych do JSON.

## Uruchomienie na telefonie — najprostsza metoda
1. Pobierz ZIP na telefon i rozpakuj go do folderu.
2. Otwórz Chrome i wejdź na https://app.netlify.com/drop
3. Zaloguj się lub utwórz konto Netlify.
4. Wybierz folder `bron_parts_finder` (po rozpakowaniu) i prześlij go w polu Drop.
5. Po publikacji otwórz adres strony.
6. W Chrome wybierz menu ⋮ → „Dodaj do ekranu głównego” lub „Zainstaluj aplikację”.
7. Zezwól na aparat, gdy Chrome o to poprosi.

Jeżeli Netlify Drop w danej wersji strony przyjmuje tylko ZIP, prześlij ZIP całego folderu. Nie wybieraj trybu budowania projektu — to statyczna aplikacja.

## Ważne ograniczenia wersji 1.0
- Wbudowane części są przykładowymi rekordami testowymi, nie pełnym katalogiem i nie potwierdzają dopasowania do auta.
- Ceny nie są pobierane na żywo. Przycisk ofert otwiera wyszukiwanie internetowe.
- Prawdziwy asystent AI wymaga backendu HTTPS i klucza API przechowywanego wyłącznie po stronie serwera.
- Rozpoznawanie części ze zdjęcia wymaga endpointu AI obsługującego obrazy. Sam podgląd zdjęcia działa lokalnie.
- Odczyt kodów wymaga obsługi BarcodeDetector w przeglądarce. Jeśli funkcja nie jest dostępna, wpisz numer ręcznie.
- Dostęp do aparatu wymaga HTTPS i zgody użytkownika.

## Następny etap rozwoju
1. Dodać bezpieczny backend AI (np. endpoint POST /api/assistant).
2. Dodać endpoint obrazu (np. POST /api/identify-part) i przesyłanie zdjęć.
3. Podłączyć legalne źródło katalogu OE/aftermarket i dostawców cen przez ich oficjalne API.
4. Dodać dekodowanie VIN przez wiarygodne źródło i dopasowanie po kodzie silnika.
5. Dodać skaner OCR numerów wybitych/nadrukowanych na częściach.

## Bezpieczeństwo
Nigdy nie umieszczaj klucza API AI w `app.js`, `index.html` ani w publicznym repozytorium. Klucz musi pozostać na serwerze.
