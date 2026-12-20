# Infrastruktura, konfiguracja chmurowa i proces wydawniczy — Remind Anyone

Niniejszy dokument stanowi kompletny inwentarz całej ręcznie skonfigurowanej infrastruktury GCP, usług Firebase, klientów OAuth, ustawień Google Play Console, konfiguracji Expo/EAS oraz lokalnego środowiska developerskiego i podpisywania aplikacji dla projektu **Remind Anyone** (`remind-anyone-fe` + backend `remindanyone`).

Dokument został zaprojektowany jako **punkt wyjścia do migracji infrastruktury do Terraform (IaC)** — zawiera macierz migrowalności, mapowanie zasobów na providery/typy Terraform oraz konkretne uwagi dotyczące importu istniejących zasobów i docelowej zgodności z RODO (EU `europe-central2`).

> **Zasada bezpieczeństwa:** Ten dokument **nie zawiera** żadnych haseł, kluczy prywatnych, tokenów ani sekretów. Wszystkie wrażliwe wartości pozostają wyłącznie w plikach ignorowanych przez Git lub w konfiguracji lokalnej poza repozytorium (patrz [Sekcja 7](#7-lista-kontrolna-sekretów-i-plików-nieśledzonych-w-git)).

---

## Przegląd i identyfikatory projektu

| Atrybut | Wartość | Źródło / Uwagi |
| :--- | :--- | :--- |
| **GCP / Firebase Project ID** | `remindanyone` | `.firebaserc`, `google-services.json`, `AGENTS.md` |
| **GCP Project Number** | `109055600533` | `google-services.json`, `eas.json` |
| **Właściciel projektu GCP** | `wlodek14a@gmail.com` (`roles/owner`) | Aktywna konfiguracja `gcloud`: `remindanyone` |
| **Android `package` / `applicationId`** | `com.wlodek14a.remindanyonefe` | `app.json`, `android/app/build.gradle`, `google-services.json` |
| **iOS `bundleIdentifier`** | `com.wlodek14a.remindanyonefe` | `app.json`, `GoogleService-Info.plist` |
| **Firebase Android App ID** | `1:109055600533:android:2000300be04e43ffb4789c` | `google-services.json` |
| **Expo / EAS Project ID** | `829116a6-a6cc-43c7-af67-fc71af8c417d` | `app.json` (`expo.extra.eas.projectId`) |
| **Expo Slug / URL Scheme** | `remind-anyone-fe` / `remindanyonefe://` | `app.json`, `AndroidManifest.xml` |
| **Domena Web (Firebase Hosting)** | `https://remindanyone.web.app` | `firebase.json`, `utils/legalLinks.ts`, `specs/CONSTITUTION.md` |
| **Backend API (Cloud Run)** | `https://remindanyone-109055600533.us-central1.run.app` | `eas.json`, `AGENTS.md` (legacy URL: `https://remindanyone-2bezimuxka-uc.a.run.app`) |
| **Firebase Storage Bucket** | `remindanyone.firebasestorage.app` | `google-services.json` |
| **Terraform State Bucket (GCS)** | `remindanyone-tfstate` (`US-CENTRAL1`) | Już utworzony bucket GCS gotowy pod `backend "gcs"` |
| **Region aktywny (Backend + DB)** | `us-central1` / strefa `us-central1-a` | Cloud Run `remindanyone` + VM `postgres-free-tier` |
| **Region docelowy (GDPR / RODO)** | `europe-central2` (Warszawa, Polska) | Wymagany przez `specs/CONSTITUTION.md` i `public/privacy/index.html` |
| **Kontakt dewelopera / RODO** | Adrian Włodarczyk (`adrianwlodarczykco@gmail.com`) | `public/privacy/index.html`, `public/delete-account/index.html` |

---

## Macierz migracji do Terraform (Podsumowanie)

Poniższa tabela zbiera wszystkie zasoby i elementy konfiguracji oraz określa, czy i w jaki sposób mogą zostać przejęte przez Terraform.

| Obszar / Zasób | Obecny stan | Migrowalność do Terraform | Sugerowany provider i zasób Terraform | Uwagi / Wskazówki migracyjne |
| :--- | :--- | :--- | :--- | :--- |
| **Projekt GCP (`remindanyone`)** | Ręczny (Console) | **Partial** | `google_project` (data source lub `import`) | Projekt już istnieje; najlepiej użyć `data "google_project"` lub zaimportować ostrożnie z `prevent_destroy = true`. |
| **Włączone API GCP** (`run`, `compute`, `androidpublisher`, `fcm`, itd.) | Ręczny / CLI | **Yes** | `google_project_service` | Pełna deklaratywna kontrola (ustawić `disable_on_destroy = false`). |
| **Service Accounts** (`play-upload`, `firebase-adminsdk-fbsvc`, dedykowane SA pod Cloud Run) | Ręczny / CLI | **Yes** | `google_service_account` | `play-upload` zaimportować; docelowo wydzielić osobne SA pod Cloud Run zamiast domyślnego `*-compute@developer`. |
| **Project IAM Bindings** | Ręczny / Domyślne | **Yes** | `google_project_iam_member` | Stosować `iam_member` (nie `iam_policy` / `iam_binding`), aby nie nadpisać automatycznych agentów usługowych GCP. |
| **Klucze JSON do SA** (`google-play-service-account.json`, `*firebase-adminsdk*.json`) | CLI / Console (lokalne pliki) | **Partial** | `google_service_account_key` (niezalecane w state) | Lepiej rotować poza state Terraform lub zastąpić Workload Identity Federation w CI/CD. |
| **Cloud Run Service (`remindanyone`)** | CLI / Source deploy | **Yes** | `google_cloud_run_v2_service` | Obsługuje Direct VPC Egress (`vpc_access.network_interfaces` + `egress = "PRIVATE_RANGES_ONLY"`). |
| **Cloud Run Public Access (`allUsers`)** | CLI / Console | **Yes** | `google_cloud_run_v2_service_iam_member` | Rola `roles/run.invoker` dla `allUsers`. |
| **Sekrety Backendu (`DATABASE_URL_PROD`)** | Plain env var na Cloud Run | **Yes** | `google_secret_manager_secret` + `google_secret_manager_secret_iam_member` | Zalecana migracja z plain env var na Secret Manager (wartość wersji ustawiana poza repo). |
| **Compute Engine VM (`postgres-free-tier`)** | Ręczny (Console/CLI) | **Yes** (VM) / **No** (stan PostgreSQL w OS) | `google_compute_instance` + `google_compute_disk` | Sama VM i dysk w pełni w Terraform (`prevent_destroy = true` na dysku); konfiguracja PostgreSQL wymaga `metadata_startup_script` lub Ansible. |
| **VPC Firewall (`allow-postgres-internal`)** | Ręczny (Console/CLI) | **Yes** | `google_compute_firewall` | Reguła INGRESS `tcp:5432` dla tagu `postgres-db` z zakresów prywatnych RFC 1918. |
| **Artifact Registry (`cloud-run-source-deploy`)** | Automatyczny (Cloud Run deploy) | **Yes** | `google_artifact_registry_repository` | Obecnie 2 repozytoria DOCKER (`us-central1` i `europe-central2`). |
| **GCS Buckets** (`remindanyone-tfstate`, `remind-anyone-web`, `run-sources-*`) | Ręczny / Automatyczny | **Yes** | `google_storage_bucket` | `remindanyone-tfstate` pozostawić jako bootstrap / backend state poza głównym state lub zaimportować ostrożnie. |
| **Projekt Firebase i rejestracja aplikacji** (Android/iOS) | Ręczny (Firebase Console) | **Yes** | `google_firebase_project`, `google_firebase_android_app`, `google_firebase_apple_app` (provider `google-beta`) | Możliwe pobranie configu przez data source `google_firebase_android_app_config`. |
| **Firebase Hosting Site** (`remindanyone.web.app`) | Ręczny + `firebase.json` | **Partial** | `google_firebase_hosting_site` (provider `google-beta`) | Zasób site w Terraform; zawartość i reguły rewrites nadal wdrażane przez Firebase CLI (`make deploy`). |
| **Firebase Storage Bucket** (`remindanyone.firebasestorage.app`) | Ręczny (Firebase Console) | **Yes** | `google_firebase_storage_bucket` (provider `google-beta`) | + reguły bezpieczeństwa przez `google_firebaserules_ruleset` / `google_firebaserules_release`. |
| **FCM / Expo Push Credentials** (klucz FCM v1 w Expo) | Ręczny (Expo Dashboard / `eas credentials`) | **No — manual only** | — | Brak oficjalnego providera Terraform dla Expo/EAS; konfiguracja w Expo Dashboard / CLI. |
| **OAuth Consent Screen & Google OAuth Clients** (Web / Android / iOS) | Ręczny (GCP Console) | **No — manual only** | — | Google Cloud Terraform provider nie wspiera zarządzania konsumenckimi klientami OAuth (`credentials`) ani pełnym OAuth Consent Screen dla aplikacji zewnętrznych. |
| **Odciski SHA-1 w Firebase** (debug, upload, Play App Signing) | Ręczny (Firebase Console) | **Partial** | `google_firebase_android_app_sha_certificate` (możliwe, gdy znany SHA-1) | Wartość SHA-1 z Play App Signing generuje Google Play — trzeba ją najpierw odczytać z Play Console. |
| **Google Play Console** (Tracks, Users & Permissions, App Content, Data Safety, Store Listing) | Ręczny (Play Console UI) | **No — manual only** | — | Brak providera Terraform; uprawnienia dla `play-upload@...` i deklaracje App Content wymagają konfiguracji w Play Console. |
| **Expo / EAS Config & Cloud Credentials** (`eas.json`, EAS Project ID, upload keystore) | Pliki w repo + EAS CLI | **No — manual only** | — | Konfiguracja deklaratywna w `eas.json` / `app.json`, sekrety i klucze w EAS / lokalnym `~/.gradle/gradle.properties`. |
| **Lokalne środowisko Android SDK / AVD / Keystores** | Skrypt `setup_android.sh` + ręczne | **No — manual only** | — | Konfiguracja stacji roboczej dewelopera (`~/android-sdk`, `pixel_34`, `~/.gradle/gradle.properties`, `.env*`). |

---

## 1. Projekt GCP, włączone API oraz IAM / Service Accounts

### 1.1 Konfiguracja lokalnego CLI `gcloud`

Lokalna konfiguracja domyślna `gcloud` może wskazywać na inny projekt/konto. Przed wykonaniem jakichkolwiek komend należy zweryfikować i aktywować konfigurację `remindanyone`:

```bash
gcloud config configurations list
gcloud config configurations activate remindanyone
# lub jawnie w każdej komendzie:
# --project=remindanyone
```

Aktywne wartości konfiguracji `remindanyone`:
- `account`: `wlodek14a@gmail.com`
- `project`: `remindanyone`

### 1.2 Włączone usługi (Enabled APIs)

Stan zweryfikowany na projekcie `remindanyone` (`gcloud services list --enabled --project=remindanyone`):

- **Google Play Publishing:**
  - `androidpublisher.googleapis.com` *(wymagane przez `eas submit` do uploadu AAB do Google Play)*
- **Cloud Run, Build & Container Registry:**
  - `run.googleapis.com`
  - `artifactregistry.googleapis.com`
  - `cloudbuild.googleapis.com`
  - `containerregistry.googleapis.com`
- **Compute, Network & Storage:**
  - `compute.googleapis.com`
  - `servicenetworking.googleapis.com`
  - `storage.googleapis.com`, `storage-api.googleapis.com`, `storage-component.googleapis.com`
- **Firebase, Hosting, Auth & FCM:**
  - `firebase.googleapis.com`
  - `firebasehosting.googleapis.com`
  - `fcm.googleapis.com`, `fcmregistrations.googleapis.com`
  - `firebaseinstallations.googleapis.com`
  - `firebaserules.googleapis.com`
  - `firebaseremoteconfig.googleapis.com`, `firebaseremoteconfigrealtime.googleapis.com`
  - `firebaseappdistribution.googleapis.com`, `firebaseextensions.googleapis.com`
  - `identitytoolkit.googleapis.com`, `securetoken.googleapis.com`
- **IAM, Logging, Monitoring & Core:**
  - `iam.googleapis.com`, `iamcredentials.googleapis.com`
  - `cloudresourcemanager.googleapis.com`, `serviceusage.googleapis.com`, `servicemanagement.googleapis.com`, `cloudapis.googleapis.com`
  - `logging.googleapis.com`, `monitoring.googleapis.com`, `cloudtrace.googleapis.com`, `telemetry.googleapis.com`, `oslogin.googleapis.com`
- **Pozostałe włączone domyślnie / pobocznie w projekcie:**
  - `aiplatform.googleapis.com`, `appengine.googleapis.com`, `backupdr.googleapis.com`, `bigquery*.googleapis.com`, `analyticshub.googleapis.com`, `cloudaicompanion.googleapis.com`, `dataform.googleapis.com`, `dataplex.googleapis.com`, `datastore.googleapis.com`, `deploymentmanager.googleapis.com`, `firestore.googleapis.com`, `pubsub.googleapis.com`, `runtimeconfig.googleapis.com`, `sql-component.googleapis.com`, `testing.googleapis.com`.
- **Celowo WYŁĄCZONE:**
  - `sqladmin.googleapis.com` — nie używamy zarządzanego Cloud SQL (baza PostgreSQL działa na VM Compute Engine).

W Terraform zarządzamy krytycznym podzbiorem przez `google_project_service` z `disable_on_destroy = false`.

### 1.3 Konta serwisowe (Service Accounts) i IAM

| Service Account | Nazwa wyświetlana | Role GCP IAM (projekt `remindanyone`) | Przeznaczenie i konwencja klucza lokalnego |
| :--- | :--- | :--- | :--- |
| `play-upload@remindanyone.iam.gserviceaccount.com` | `Google Play Upload` | *(brak ról na poziomie projektu GCP — uprawnienia nadane w Google Play Console)* | Upload AAB do Google Play przez `eas submit` (`Makefile`: `submit-internal`, `publish-internal`). Lokalny klucz: `./google-play-service-account.json` (gitignored). |
| `firebase-adminsdk-fbsvc@remindanyone.iam.gserviceaccount.com` | `firebase-adminsdk` | `roles/firebase.sdkAdminServiceAgent`, `roles/iam.serviceAccountTokenCreator` | Firebase Admin SDK / poświadczenia FCM v1 dla Expo Push. Lokalny klucz: `remindanyone-firebase-adminsdk-fbsvc-*.json` (gitignored). |
| `109055600533-compute@developer.gserviceaccount.com` | `Compute Engine default service account` | `roles/editor`, `roles/cloudsql.client`, `roles/storage.objectViewer` | Aktualne konto uruchomieniowe usługi Cloud Run `remindanyone`. **Rekomendacja Terraform:** wydzielić dedykowane SA (np. `remindanyone-backend@remindanyone.iam.gserviceaccount.com`) bez `roles/editor`. |

Dodatkowo właścicielem projektu jest `user:wlodek14a@gmail.com` (`roles/owner`), a w IAM występują standardowe konta Google-managed Service Agents (`@gcp-sa-*`, `@serverless-robot-prod.iam.gserviceaccount.com`, `@cloudbuild.gserviceaccount.com`).

#### Komendy `gcloud` odtwarzające konto `play-upload` (odniesienie CLI)

```bash
# 1. Włączenie Google Play Android Developer API
gcloud services enable androidpublisher.googleapis.com --project=remindanyone

# 2. Utworzenie konta serwisowego
gcloud iam service-accounts create play-upload \
  --display-name="Google Play Upload" \
  --project=remindanyone

# 3. Wygenerowanie lokalnego klucza JSON (NIE commitować do Git!)
gcloud iam service-accounts keys create ./google-play-service-account.json \
  --iam-account=play-upload@remindanyone.iam.gserviceaccount.com \
  --project=remindanyone
```

> Po utworzeniu konta `play-upload@remindanyone.iam.gserviceaccount.com` należy je **ręcznie zaprosić w Google Play Console** (patrz [Sekcja 5](#5-google-play-console-konfiguracja-ręczna)).

---

## 2. Infrastruktura Backendu i Bazy Danych

### 2.1 Cloud Run — Backend API (`remindanyone`)

| Parametr | Aktualna wartość | Uwagi pod Terraform (`google_cloud_run_v2_service`) |
| :--- | :--- | :--- |
| **Nazwa usługi** | `remindanyone` | `name = "remindanyone"` |
| **Region (obecny)** | `us-central1` | `location = "us-central1"` (docelowo: `europe-central2`) |
| **Publiczny URL** | `https://remindanyone-109055600533.us-central1.run.app` | Używany w `EXPO_PUBLIC_API_URL` (`.env*`, `eas.json`) |
| **Dostęp publiczny** | `allUsers` → `roles/run.invoker` | `google_cloud_run_v2_service_iam_member` |
| **Service Account** | `109055600533-compute@developer.gserviceaccount.com` | Zalecane zastąpienie dedykowanym SA w Terraform |
| **Obraz kontenera** | `us-central1-docker.pkg.dev/remindanyone/cloud-run-source-deploy/remindanyone` | Budowany z repozytorium backendu (`remind-anyone-be-fastapi`) |
| **Port / Zasoby** | Port `8080` (`http1`), `1000m` CPU, `512Mi` RAM, `startup-cpu-boost: true` | `template.containers[0].resources.limits` + `startup_cpu_boost = true` |
| **Direct VPC Egress** | `network: default`, `subnetwork: default`, `vpc-access-egress: private-ranges-only` | `template.vpc_access { network_interfaces { network = "default", subnetwork = "default" }, egress = "PRIVATE_RANGES_ONLY" }` |
| **Zmienne środowiskowe (tylko nazwy)** | `DATABASE_URL_PROD`, `GOOGLE_CLIENT_ID` | **Nigdy nie wpisywać wartości w kodzie TF!** Przenieść `DATABASE_URL_PROD` do Secret Manager (`value_source.secret_key_ref`). |

### 2.2 Compute Engine VM — Self-hosted PostgreSQL (`postgres-free-tier`)

Projekt nie korzysta z zarządzanego Cloud SQL (`sqladmin.googleapis.com` nie jest włączone). Baza danych **PostgreSQL** (`remind_anyone`, port `5432`) działa na darmowej maszynie wirtualnej Compute Engine:

| Parametr | Aktualna wartość | Uwagi pod Terraform |
| :--- | :--- | :--- |
| **Nazwa VM** | `postgres-free-tier` | `google_compute_instance` |
| **Strefa** | `us-central1-a` | Always Free Tier (`e2-micro` w regionach US); uwaga dot. RODO poniżej |
| **Typ maszyny** | `e2-micro` | `machine_type = "e2-micro"` |
| **Dysk systemowy/danych** | `30 GB` (`PERSISTENT`, `ubuntu-2204-lts`) | `lifecycle { prevent_destroy = true }` przy migracji |
| **Sieć / IP wewnętrzne** | VPC `default`, IP wewnętrzne `10.128.0.2` | Docelowo zarezerwować statyczne IP wewnętrzne (`google_compute_address` typ `INTERNAL`) |
| **IP zewnętrzne (ephemeral)** | `35.225.168.57` | Warto rozważyć usunięcie lub ograniczenie SSH do IAP (`35.235.240.0/20`) |
| **Tagi sieciowe** | `postgres-db` | Cel dla reguły firewall `allow-postgres-internal` |
| **Service Account VM** | *(brak przypisanego SA)* | `serviceAccounts: []` |
| **Baza danych (OS-level)** | PostgreSQL, baza `remind_anyone`, port `5432` | Skonfigurowane ręcznie wewnątrz Ubuntu (`postgresql.conf`, `pg_hba.conf`, role DB) |

#### Reguły VPC Firewall (`default`)

| Nazwa reguły | Kierunek | Źródła (`source_ranges`) | Protokół/Port | Tagi docelowe | Uwagi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`allow-postgres-internal`** | `INGRESS` | `172.16.0.0/12`, `10.0.0.0/8`, `192.168.0.0/16` | `tcp:5432` | `postgres-db` | **Niestandardowa reguła** zezwalająca Cloud Run (Direct VPC Egress) na połączenie z PostgreSQL na VM. W pełni migrowalna do `google_compute_firewall`. |
| `default-allow-internal` | `INGRESS` | `10.128.0.0/9` | `tcp/udp:0-65535, icmp` | *(cała sieć)* | Domyślna reguła VPC `default`. |
| `default-allow-ssh` | `INGRESS` | `0.0.0.0/0` | `tcp:22` | *(cała sieć)* | Domyślna reguła VPC `default` (w Terraform warto zawęzić do IAP). |
| `default-allow-icmp`, `default-allow-rdp` | `INGRESS` | `0.0.0.0/0` | `icmp`, `tcp:3389` | *(cała sieć)* | Domyślne reguły VPC `default` (`default-allow-rdp` zbędne dla Linuxa). |

### 2.3 Artifact Registry i GCS Buckets

- **Artifact Registry (`DOCKER`):**
  - `projects/remindanyone/locations/us-central1/repositories/cloud-run-source-deploy`
  - `projects/remindanyone/locations/europe-central2/repositories/cloud-run-source-deploy`
- **Google Cloud Storage Buckets:**
  - `remindanyone-tfstate` (`US-CENTRAL1`) — dedykowany bucket na stan Terraform (`backend "gcs"`).
  - `remind-anyone-web` (`EUROPE-CENTRAL2`) — bucket w regionie UE.
  - `run-sources-remindanyone-us-central1` (`US-CENTRAL1`) — źródła budowania Cloud Run (US).
  - `run-sources-remindanyone-europe-central2` (`EUROPE-CENTRAL2`) — źródła budowania Cloud Run (EU).

### 2.4 Ważna rozbieżność GDPR / RODO (EU Data Residency)

> **Uwaga architektoniczna przed produkcyjnym startem:**
> Dokument [`specs/CONSTITUTION.md`](../specs/CONSTITUTION.md) (Sekcja 2) oraz opublikowana Polityka Prywatności ([`public/privacy/index.html`](../public/privacy/index.html)) deklarują, że backend API i baza danych PostgreSQL działają w Google Cloud w **Warszawie, Polska (`europe-central2`, EOG)**.
>
> W chwili audytu aktywny Cloud Run (`remindanyone`) oraz VM bazodanowa (`postgres-free-tier`) wciąż działają w **`us-central1` / `us-central1-a`** (ze względu na `e2-micro` Always Free Tier w regionach US), mimo że istnieją już zasoby pomocnicze w `europe-central2` (`cloud-run-source-deploy`, `remind-anyone-web`, `run-sources-remindanyone-europe-central2`).
>
> **Akcja przy migracji do Terraform:** Albo przenieść Cloud Run + bazę PostgreSQL do `europe-central2` i zaktualizować `EXPO_PUBLIC_API_URL` (rekomendowane dla pełnej zgodności z `CONSTITUTION.md` i `/privacy`), albo zaktualizować treść Polityki Prywatności tak, aby dokładnie odzwierciedlała rzeczywisty region przetwarzania danych.

---

## 3. Usługi Firebase

### 3.1 Firebase Hosting (`remindanyone.web.app`)

- **Powiązanie projektu:** `.firebaserc` wskazuje `"default": "remindanyone"`.
- **Konfiguracja (`firebase.json`):**
  - `public`: `"dist"` (wynik statycznego eksportu Expo Web `web.output: "static"` z `app.json`).
  - `ignore`: `["firebase.json", "**/.*"]`.
  - `rewrites`: `**` → `/index.html` (SPA routing dla Expo Router).
- **Statyczne strony prawne i informacyjne (`public/` → kopiowane do `dist/`):**
  - `https://remindanyone.web.app/privacy` (`public/privacy/index.html`) — dwujęzyczna (EN/PL) Polityka Prywatności.
  - `https://remindanyone.web.app/delete-account` (`public/delete-account/index.html`) — instrukcja usunięcia konta i danych (30-dniowe okno).
  - `https://remindanyone.web.app/about` (`public/about/index.html`) — opis aplikacji.
  - Linkowanie z aplikacji przez `utils/legalLinks.ts` z automatycznym parametrem `?lang=pl|en`.
- **Wdrażanie:** `make deploy` wykonuje `make build-web` (`rm -rf dist .expo && npx expo export -c`) oraz `npx firebase deploy --only hosting`.
  - *Uwaga:* Nie uruchamiać `make deploy` równolegle z `npx expo run:android`, ponieważ `build-web` usuwa `.expo` i czyści cache Metro.

### 3.2 Firebase Storage

- Bucket zadeklarowany w `google-services.json`: `remindanyone.firebasestorage.app`.
- Obecnie aplikacja frontendowa nie wysyła bezpośrednio plików do Firebase Storage (zdjęcia profilowe pochodzą z URL konta Google), ale bucket jest częścią konfiguracji projektu Firebase.

### 3.3 Powiadomienia Push (FCM + Expo Push Notifications)

- **Architektura dostarczania (Android):**
  1. Klient Android inicjalizuje Firebase na podstawie `google-services.json` oraz pluginu Gradle `com.google.gms:google-services:4.4.1` (`android/build.gradle`, `android/app/build.gradle`).
  2. Po zalogowaniu `services/notifications.ts` (`registerForPushNotificationsAsync`) konfiguruje kanały Android:
     - `'default'` (`AndroidImportance.MAX`, wibracja `[0, 250, 250, 250]`, kolor `#FF231F7C`) — powiadomienia push z backendu.
     - `'reminders-level-1'` (`AndroidImportance.DEFAULT`, kolor `#1E6DAC`) — lokalnie harmonogramowane alerty przypomnień (`FEAT-006`).
  3. Na fizycznych urządzeniach (`Device.isDevice`) pobiera `Notifications.getExpoPushTokenAsync()` i wysyła token na backend przez `PUT /auth/me/device-token`.
  4. Backend (`remind-anyone-be-fastapi`) wysyła komunikaty do Expo Push Service, który przekazuje je do urządzeń Android poprzez **Firebase Cloud Messaging (FCM v1)**.
- **Konfiguracja ręczna wymagana w Expo / EAS:**
  - Aby Expo Push Service mógł wysyłać powiadomienia przez FCM v1 dla pakietu `com.wlodek14a.remindanyonefe`, w projekcie Expo (`829116a6-a6cc-43c7-af67-fc71af8c417d`) musi być wgrany klucz konta serwisowego Firebase Admin SDK (`firebase-adminsdk-fbsvc@remindanyone.iam.gserviceaccount.com`) — przez panel Expo (*Project Settings → Credentials → Android → FCM V1 Service Account Key*) lub komendę `eas credentials`.
- **Planowany rozwój (`FEAT-007`):** W przyszłości przewidziane jest dodanie `expo-task-manager` i headless data-only push z backendu (`specs/features/007-android-background-push-notification-scheduling.md`).

### 3.4 Pliki konfiguracyjne Firebase w repozytorium

| Plik | Śledzony w Git? | Przeznaczenie |
| :--- | :--- | :--- |
| `./google-services.json` | **Tak** | Konfiguracja Firebase Android (`app.json` → `android.googleServicesFile`). Zawiera publiczne ID aplikacji Firebase i klientów OAuth (bez kluczy prywatnych). |
| `./android/app/google-services.json` | **Nie** (`/android` w `.gitignore`) | Lokalna kopia używana bezpośrednio przez plugin Gradle `com.google.gms.google-services`. Po każdej aktualizacji `./google-services.json` (np. dodaniu SHA-1) należy zsynchronizować tę kopię (lub uruchomić `npx expo prebuild`). |
| `./GoogleService-Info.plist` | **Tak** | Konfiguracja OAuth iOS (`app.json` → `ios.googleServicesFile`). Zawiera `CLIENT_ID`, `REVERSED_CLIENT_ID`, `BUNDLE_ID`. |

---

## 4. Klienci Google OAuth / Sign-In i odciski SHA-1

Klienci OAuth są skonfigurowani w projekcie GCP `remindanyone` (`109055600533`) w sekcji **APIs & Services → Credentials** oraz **OAuth consent screen** (obecnie zarządzane ręcznie w konsoli GCP — brak pełnego wsparcia w Terraform).

### 4.1 Zestawienie klientów OAuth (publiczne Client ID)

| Platforma | Typ (`client_type`) | Client ID | Zmienna / Plik w projekcie | Zastosowanie |
| :--- | :--- | :--- | :--- | :--- |
| **Web** | Web application (`3`) | `109055600533-ms8t817jkv0g4svccgu8okfon4l2bnlv.apps.googleusercontent.com` | `EXPO_PUBLIC_GOOGLE_CLIENT_ID` (`.env*`, `eas.json`), `google-services.json`, backend `GOOGLE_CLIENT_ID` | Używany w `app/(auth)/login.web.tsx` (`expo-auth-session`, `ResponseType.IdToken`, zakresy `openid`, `profile`, `email`) oraz jako `webClientId` w `app/(auth)/login.tsx` (`@react-native-google-signin/google-signin`, `offlineAccess: true`) do wydania `idToken` weryfikowanego przez backend (`POST /auth/login`). |
| **Android** | Android (`1`) | `109055600533-i04i5qvni8snlpe3mj08ra5kqu0hm0vf.apps.googleusercontent.com` | `EXPO_PUBLIC_ANDROID_CLIENT_ID` (`.env*`, `eas.json`), `google-services.json` | Powiązany z pakietem `com.wlodek14a.remindanyonefe` i odciskiem SHA-1 `2986707a8ecefba3e3717842b7cb1c460ab20040`. |
| **iOS** | iOS | `109055600533-nr1aad6c7aff1hpgqo3aipf1l5634jmh.apps.googleusercontent.com` | `GoogleService-Info.plist` | Powiązany z bundle ID `com.wlodek14a.remindanyonefe` i `REVERSED_CLIENT_ID`: `com.googleusercontent.apps.109055600533-nr1aad6c7aff1hpgqo3aipf1l5634jmh`. |

### 4.2 Wymagane ustawienia Web OAuth Client

W Google Cloud Console dla klienta Web (`109055600533-ms8t817jkv0g4svccgu8okfon4l2bnlv...`) muszą być skonfigurowane:
- **Authorized JavaScript origins:** `https://remindanyone.web.app`, lokalne adresy dev (np. `http://localhost:8081`).
- **Authorized redirect URIs:** `https://remindanyone.web.app` (oraz ścieżki redirect używane przez `makeRedirectUri({ preferLocalhost: true })`, np. `http://localhost:8081`).

### 4.3 Wymagane odciski SHA-1 dla Android Google Sign-In

Aby Google Sign-In na Androidzie (`@react-native-google-signin/google-signin`) nie kończył się błędem `DEVELOPER_ERROR` (kod `10`), **każdy klucz podpisujący używany do budowania lub dystrybucji aplikacji** musi mieć dodany swój odcisk **SHA-1** w Firebase Console (*Project Settings → Your apps → Android `com.wlodek14a.remindanyonefe` → Add fingerprint*) oraz/lub jako osobny klient Android OAuth w GCP Console (a następnie zaktualizowany `google-services.json`):

1. **Debug keystore** (`android/app/debug.keystore`) — dla lokalnych buildów debug (`make build-dev`, `npx expo run:android`).
2. **Upload keystore** (wskazywany przez `REMIND_UPLOAD_STORE_FILE` / kopia `@wlodek14a__remind-anyone-fe.bak.jks`) — dla lokalnych standalone release APK/AAB testowanych bezpośrednio na urządzeniu.
3. **Google Play App Signing key** — pobierany z Google Play Console (*Test and release / Setup → App integrity → App signing → App signing key certificate → SHA-1*). **Krytyczny dla instalacji z Google Play** (Internal Testing, Closed/Open Beta, Production), ponieważ Google Play przepakowuje AAB i podpisuje wynikowe APK własnym kluczem!
4. **Internal App Sharing key** *(opcjonalnie)* — jeśli dystrybucja odbywa się przez Google Play Internal App Sharing (osobny certyfikat w *App integrity*).

Przydatne komendy do odczytu SHA-1 lokalnych keystore'ów:

```bash
# Debug keystore
keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android -keypass android | grep SHA1

# Upload keystore (podaj ścieżkę i alias z ~/.gradle/gradle.properties)
keytool -list -v -keystore <SCIEZKA_DO_UPLOAD_KEYSTORE.jks> -alias <ALIAS> | grep SHA1
```

---

## 5. Google Play Console (Konfiguracja ręczna)

Cała konfiguracja sklepu Google Play jest **manualna (niepodlegająca migracji do Terraform)**.

### 5.1 Kanały dystrybucji (Tracks)

- **Internal testing (`internal`)** — aktywny cel automatyzacji `make publish-internal` / `eas submit --profile internal`. Zapewnia natychmiastową dystrybucję do wybranej listy testerów bez pełnego review sklepu.
- **Closed testing (Alpha)** — wymagane (m.in. wymóg testerów przez 14 dni dla nowych kont osobistych Play Console przed wnioskowaniem o dostęp produkcyjny).
- **Open testing (Beta)** — opcjonalny otwarty kanał testowy.
- **Production** — publiczna publikacja w Google Play.

### 5.2 Uprawnienia konta serwisowego (`Users and permissions`)

Aby `eas submit` działał z plikiem `./google-play-service-account.json`:
1. W Google Play Console przejdź do **Users and permissions → Invite new users**.
2. Wpisz adres: `play-upload@remindanyone.iam.gserviceaccount.com`.
3. W zakładce **App permissions** dodaj aplikację `Remind Anyone` (`com.wlodek14a.remindanyonefe`) i przyznaj uprawnienia z grupy **Releases** (co najmniej *View app information and download bulk reports*, *Release apps to testing tracks*, opcjonalnie *Release to production, exclude devices, and use Play App Signing* przy publikacji produkcyjnej; **nie przyznawać** uprawnień finansowych ani administracyjnych konta).
4. Zapisz i wyślij zaproszenie (dla kont serwisowych jest akceptowane automatycznie po kilku minutach propagacji).

### 5.3 Deklaracje App Content, Data Safety i Store Listing

Wszystkie deklaracje w Play Console muszą pozostać spójne z [`specs/CONSTITUTION.md`](../specs/CONSTITUTION.md) i [`specs/features/005-legal-and-compliance.md`](../specs/features/005-legal-and-compliance.md):

- **Privacy Policy URL:** `https://remindanyone.web.app/privacy`
- **Account / Data Deletion URL:** `https://remindanyone.web.app/delete-account`
- **Website / About URL:** `https://remindanyone.web.app/about`
- **Developer contact:** Adrian Włodarczyk (`adrianwlodarczykco@gmail.com`)
- **Data Safety:**
  - Zbierane dane: konto (e-mail, username, imię/nazwisko, URL zdjęcia profilowego z Google Sign-In), treść przypomnień, relacje znajomych (dodawane ręcznie po e-mailu/username), Expo Push Tokens.
  - **Brak dostępu do kontaktów urządzenia** (aplikacja nie używa `READ_CONTACTS` ani `expo-contacts`).
  - Brak reklam i SDK śledzących między aplikacjami; dane przesyłane po HTTPS; usunięcie konta i danych w ciągu 30 dni.
- **Store Listing Assets (w repozytorium):** katalog `store-assets/` zawiera gotowe materiały graficzne:
  - `play-icon-512.png` (ikona 512×512)
  - `feature-graphic-1024x500.png` (grafika wyróżniająca 1024×500)
  - `screen1-welcome.png` – `screen7-profile.png` (zrzuty ekranu aplikacji)

### 5.4 Uwaga: `releaseStatus: "draft"` vs `"completed"` w `eas.json`

W `eas.json` profil `submit.internal.android` ma obecnie ustawione:

```json
"releaseStatus": "draft"
```

- **`"draft"` jest wymagane**, dopóki aplikacja w Google Play Console ma status **Draft App** (tj. przed ukończeniem wstępnej konfiguracji sklepu i zatwierdzeniem pierwszego wydania) — w przeciwnym razie Google Play Developer API zwróci błąd przy próbie automatycznego ukończenia wydania. Po każdym `make publish-internal` należy wejść w Play Console i ręcznie sfinalizować/udostępnić szkic wydania.
- **`"completed"`** można ustawić dopiero po wyjściu aplikacji ze stanu *Draft* — od tego momentu `make publish-internal` będzie automatycznie publikować nową wersję do testerów na ścieżce `internal`.
- Każde wysłanie AAB wymaga wyższego `versionCode` (zsynchronizowanego w `app.json` i `android/app/build.gradle`). Cel `make bump-version` (`scripts/bump-version.js`, domyślnie `BUMP=patch`, opcjonalnie `BUMP=minor|major|code`) automatycznie podbija `version` oraz `versionCode` w obu plikach i jest wywoływany automatycznie jako pierwszy krok `make publish-internal`.

---

## 6. Expo / EAS, lokalne podpisywanie Androida i środowisko dev

### 6.1 Konfiguracja Expo i profili EAS (`app.json`, `eas.json`)

- **Expo Project ID:** `829116a6-a6cc-43c7-af67-fc71af8c417d` (`app.json` → `extra.eas.projectId`).
- **Profile `eas.json`:**
  - `build.development`: `developmentClient: true`, `distribution: "internal"`, przekazuje `EXPO_PUBLIC_API_URL`.
  - `build.preview`: `distribution: "internal"`, `android.buildType: "apk"`, przekazuje `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_ANDROID_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_CLIENT_ID`.
  - `build.simulator`: `distribution: "internal"`, `ios.simulator: true`, te same 3 zmienne `EXPO_PUBLIC_*`.
  - `build.production`: buduje `.aab` pod Google Play, te same 3 zmienne `EXPO_PUBLIC_*`.
  - `submit.internal.android`: wskazuje `./google-play-service-account.json`, `track: "internal"`, `releaseStatus: "draft"`.

### 6.2 Lokalne podpisywanie wydań Androida (`~/.gradle/gradle.properties`)

Plik `android/app/build.gradle` obsługuje dwa schematy podpisywania dla `buildTypes.release`:
- Gdy w środowisku Gradle zdefiniowana jest właściwość `REMIND_UPLOAD_STORE_FILE`, Gradle używa `signingConfigs.release` (klucz upload dla Google Play).
- Gdy nie jest zdefiniowana, następuje fallback do `signingConfigs.debug` (`android/app/debug.keystore`) dla wygody lokalnych testów.

Wymagane klucze w pliku **`~/.gradle/gradle.properties`** (poza repozytorium — **nigdy nie wpisywać haseł do `android/gradle.properties`**):

```properties
REMIND_UPLOAD_STORE_FILE=/bezwzgledna/sciezka/do/upload-keystore.jks
REMIND_UPLOAD_STORE_PASSWORD=<HASLO_KEYSTORE>
REMIND_UPLOAD_KEY_ALIAS=<ALIAS_KLUCZA>
REMIND_UPLOAD_KEY_PASSWORD=<HASLO_KLUCZA>
```

> **Uwaga:** Plik `@wlodek14a__remind-anyone-fe.bak.jks` znajdujący się lokalnie w katalogu głównym repozytorium (zignorowany przez `*.jks` w `.gitignore`) to kopia klucza upload. Należy utrzymywać jego bezpieczną kopię zapasową offline (np. w menedżerze haseł) — utrata klucza upload wymaga procedury resetu klucza w Google Play Console.

### 6.3 Zmienne środowiskowe `.env*` (tylko nazwy kluczy)

Lokalne pliki `.env`, `.env.development` i `.env.production` (wszystkie w `.gitignore`) definiują następujące zmienne:

| Nazwa zmiennej | Pliki `.env*` | `env.d.ts` | `eas.json` | Przeznaczenie |
| :--- | :---: | :---: | :---: | :--- |
| `EXPO_PUBLIC_API_URL` | Tak | Tak | Tak | Bazowy adres URL backendu Cloud Run (domyślny fallback w `services/api.ts`: `http://localhost:8080`). |
| `EXPO_PUBLIC_GOOGLE_CLIENT_ID` | Tak | Tak | Tak | Web OAuth Client ID (używany w Web login oraz jako `webClientId` w Android Google Sign-In). |
| `EXPO_PUBLIC_ANDROID_CLIENT_ID` | Tak | *(brak wpisu)* | Tak | Android OAuth Client ID (powiązany z pakietem i SHA-1). |
| `EXPO_PUBLIC_E2E` | Opcjonalna | — | — | Gdy `'true'`, włącza tryb E2E (`FEAT-009`: wyciszenie LogBox i dostępność `login-dev`). |

### 6.4 Instalacja Android SDK i konfiguracja emulatora (`setup_android.sh`, `Makefile`)

- **Android SDK (`setup_android.sh`):**
  - Wymaga pobranego archiwum `$HOME/commandlinetools-linux-14742923_latest.zip`.
  - Instaluje do `$HOME/android-sdk`: `platform-tools`, `platforms;android-34`, `build-tools;34.0.0`.
  - Zmienne powłoki: `ANDROID_HOME=$HOME/android-sdk` oraz dodanie `$ANDROID_HOME/platform-tools`, `$ANDROID_HOME/emulator`, `$ANDROID_HOME/cmdline-tools/latest/bin` do `PATH`.
- **Emulator AVD (`pixel_34`):**
  - Profil AVD `pixel_34` (Android 14 / API 34, x86_64 z Google Play) w `~/.android/avd/pixel_34.avd/config.ini` z ustawionym `hw.keyboard=yes`.
  - Uruchamiany przez `make emulator`:
    ```bash
    env QT_QPA_PLATFORM=xcb $HOME/android-sdk/emulator/emulator -avd pixel_34 -gpu swiftshader_indirect -no-snapshot-load
    ```
    (`QT_QPA_PLATFORM=xcb` zapobiega zawieszaniu okna na GNOME Wayland, `-gpu swiftshader_indirect` unika zawieszeń sterownika GPU, `-no-snapshot-load` wymusza czysty start).

### 6.5 Workflow publikacji `make publish-internal`

Zdefiniowany w `Makefile` 3-etapowy lokalny pipeline wydawniczy do kanału Google Play Internal Testing (`make publish-internal`, opcjonalnie z nadpisaniem `BUMP=patch|minor|major|code`, domyślnie `BUMP=patch`):

1. **`make bump-version`** → uruchamia `node scripts/bump-version.js $(BUMP)`, automatycznie podbijając `version` oraz `versionCode` jednocześnie w `app.json` i `android/app/build.gradle`.
2. **`make build-prod-local`** → uruchamia `cd android && ./gradlew bundleRelease` na lokalnym komputerze (bez limitów EAS Cloud Build), produkując podpisany kluczem upload plik `android/app/build/outputs/bundle/release/app-release.aab`.
3. **`make submit-internal`** → uruchamia `eas submit --platform android --profile internal --path android/app/build/outputs/bundle/release/app-release.aab`, używając `./google-play-service-account.json` i profilu `internal` z `eas.json`.
- **Alternatywa w chmurze EAS:** `make bump-version` → `make build-prod` → `make submit-internal-eas` (`eas submit --platform android --profile internal --latest`).

---

## 7. Lista kontrolna sekretów i plików nieśledzonych w Git

Poniższe pliki **nigdy nie mogą trafić do repozytorium Git** (chronione przez `.gitignore` lub przechowywane poza repozytorium):

| Plik / Wzorzec | Lokalizacja | W `.gitignore`? | Jak odtworzyć / skąd pochodzi |
| :--- | :--- | :---: | :--- |
| `.env`, `.env.development`, `.env.production`, `.env*.local` | Katalog główny repo | Tak | Utworzyć lokalnie ze zmiennymi `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_GOOGLE_CLIENT_ID`, `EXPO_PUBLIC_ANDROID_CLIENT_ID` (wartości publicznych URL/Client ID widoczne także w `eas.json`). |
| `google-play-service-account.json` | Katalog główny repo | Tak | Wygenerować nowy klucz dla `play-upload@remindanyone.iam.gserviceaccount.com` przez `gcloud iam service-accounts keys create` (i unieważnić stary klucz przy rotacji). |
| `*firebase-adminsdk*.json` (np. `remindanyone-firebase-adminsdk-fbsvc-*.json`) | Katalog główny repo | Tak | Wygenerować w Firebase Console (*Project Settings → Service accounts → Generate new private key*) dla `firebase-adminsdk-fbsvc@remindanyone.iam.gserviceaccount.com`. |
| `*.jks` (np. `@wlodek14a__remind-anyone-fe.bak.jks`), `*.p8`, `*.p12`, `*.key`, `*.mobileprovision`, `*.pem` | Katalog główny repo / lokalnie | Tak | **Brak automatycznego odtworzenia!** Przechowywać w zaszyfrowanym backupie / menedżerze haseł. Utrata upload keystore wymaga procedury *Upload key reset* w Google Play Console. |
| `~/.gradle/gradle.properties` | Katalog domowy użytkownika | *(poza repo)* | Ręcznie wpisać `REMIND_UPLOAD_STORE_FILE`, `REMIND_UPLOAD_STORE_PASSWORD`, `REMIND_UPLOAD_KEY_ALIAS`, `REMIND_UPLOAD_KEY_PASSWORD`. |
| `/android` i `/ios` | Katalog główny repo | Tak | Generowane przez `npx expo prebuild` (w tym lokalny `android/app/debug.keystore`, kopia `android/app/google-services.json`, `android/app/build.gradle`). *Uwaga:* przy `prebuild --clean` upewnić się, że konfiguracja `signingConfigs.release` (`REMIND_UPLOAD_*`) w `android/app/build.gradle` zostanie zachowana. |
| `.firebase/`, `.expo/`, `dist/`, `web-build/` | Katalog główny repo | Tak | Artefakty cache/build generowane automatycznie przez Expo i Firebase CLI. |

---

## 8. Sugerowany plan migracji do Terraform

W projekcie istnieje już bucket GCS **`remindanyone-tfstate`**, co pozwala od razu wdrożyć zdalny stan Terraform.

### 8.1 Proponowana struktura katalogów (np. w osobnym repo infra lub `infra/terraform/`)

```text
infra/terraform/
├── versions.tf        # terraform { backend "gcs" { bucket = "remindanyone-tfstate", prefix = "prod" } }
├── providers.tf       # google + google-beta (project = "remindanyone", region = var.region)
├── variables.tf       # project_id, region (docelowo "europe-central2"), zone, db_vm_name
├── apis.tf            # google_project_service (enable APIs, disable_on_destroy = false)
├── iam.tf             # google_service_account (play-upload, backend SA) + google_project_iam_member
├── network.tf         # google_compute_firewall (allow-postgres-internal) + internal IP address
├── database_vm.tf     # google_compute_instance (postgres-free-tier) + prevent_destroy na dysku
├── artifacts.tf       # google_artifact_registry_repository + google_storage_bucket
├── secrets.tf         # google_secret_manager_secret (DATABASE_URL_PROD)
├── cloud_run.tf       # google_cloud_run_v2_service (Direct VPC Egress) + allUsers invoker
└── firebase.tf        # google_firebase_project, android/apple app, hosting site, storage bucket
```

### 8.2 Kolejność kroków bezpiecznej migracji

1. **Bootstrap & Import bez zmian (zero-diff):** Zdefiniować istniejące zasoby w bieżącym regionie (`us-central1`) i zaimportować je poleceniem `terraform import` (lub blokami `import {}` w Terraform 1.5+), aż `terraform plan` pokaże `0 to add, 0 to change, 0 to destroy`.
2. **Utwardzenie bezpieczeństwa (Hardening):**
   - Wydzielić dedykowane konto serwisowe dla Cloud Run (zamiast `109055600533-compute@developer.gserviceaccount.com` z `roles/editor`).
   - Przenieść `DATABASE_URL_PROD` ze zmiennej tekstowej Cloud Run do Google Secret Manager (`google_secret_manager_secret`).
   - Zawęzić SSH do VM bazy danych (IAP) i zarezerwować statyczne wewnętrzne IP dla VM.
3. **Migracja regionalna pod RODO (`us-central1` → `europe-central2`):**
   - Zduplikować/utworzyć docelowy stack (`database_vm` + `cloud_run`) w `europe-central2` (Warszawa), przeprowadzić dump & restore bazy `remind_anyone`, przepiąć `EXPO_PUBLIC_API_URL` i po weryfikacji wygasić stare zasoby w `us-central1`.
4. **Elementy pozostające poza Terraform (runbook manualny):** OAuth Consent Screen i klienci OAuth, odciski SHA-1 z Play App Signing, Google Play Console (Tracks, Data Safety, zaproszenie `play-upload`), FCM v1 credentials w Expo Dashboard oraz lokalne `~/.gradle/gradle.properties`.
