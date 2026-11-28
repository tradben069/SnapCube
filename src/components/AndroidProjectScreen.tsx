import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { Check, Copy, Download, FileCode2, FolderTree } from 'lucide-react';
import { ANDROID_CORE_FILES, AndroidSourceFile } from '../data/androidCoreFiles';
import { ANDROID_MONETIZATION_FILES } from '../data/androidMonetizationFiles';
import { ANDROID_UI_FILES } from '../data/androidUiFiles';
import { Language, TRANSLATIONS } from '../i18n/translations';

interface AndroidProjectScreenProps {
  lang: Language;
}

const ALL_FILES: AndroidSourceFile[] = [
  ...ANDROID_CORE_FILES,
  ...ANDROID_MONETIZATION_FILES,
  ...ANDROID_UI_FILES,
];

const CATEGORY_LABELS: Record<AndroidSourceFile['category'], Record<Language, string>> = {
  gradle: {
    fr: 'Gradle, CI & APK',
    en: 'Gradle, CI & APK',
    ar: 'ملفات Gradle وبناء APK',
    es: 'Gradle, CI y APK',
    de: 'Gradle, CI & APK',
  },
  config: {
    fr: 'Manifest & AppConfig',
    en: 'Manifest & AppConfig',
    ar: 'الإعدادات و Manifest',
    es: 'Manifest y AppConfig',
    de: 'Manifest & AppConfig',
  },
  domain: {
    fr: 'Domaine, Vision & Solveur',
    en: 'Domain, Vision & Solver',
    ar: 'المنطق والرؤية والمحلل',
    es: 'Dominio, Visión y Motor',
    de: 'Domäne, Vision & Solver',
  },
  ui: {
    fr: 'OpenGL ES 3D, ViewModel & Compose',
    en: 'OpenGL ES 3D, ViewModel & Compose',
    ar: 'واجهات Compose و OpenGL 3D',
    es: 'OpenGL ES 3D, ViewModel y Compose',
    de: 'OpenGL ES 3D, ViewModel & Compose',
  },
  resources: {
    fr: 'Ressources Multilingues (5 langues + RTL)',
    en: 'Multilingual Resources (5 languages + RTL)',
    ar: 'ملفات اللغات الخمس ودعم RTL',
    es: 'Recursos multilingües (5 idiomas + RTL)',
    de: 'Mehrsprachige Ressourcen (5 Sprachen + RTL)',
  },
};

const APK_BANNER: Record<Language, { title: string; desc: string; cta: string }> = {
  fr: {
    title: 'Génération de l’APK (app-debug.apk) prête à l’emploi',
    desc: 'Le projet inclut gradle.properties et le workflow GitHub Actions (.github/workflows/build-apk.yml) pour compiler automatiquement votre APK dans le cloud ou via Android Studio.',
    cta: 'Voir build-apk.yml',
  },
  en: {
    title: 'Ready-to-build APK (app-debug.apk) workflow included',
    desc: 'Includes gradle.properties and the GitHub Actions workflow (.github/workflows/build-apk.yml) to build your APK automatically in the cloud or via Android Studio.',
    cta: 'View build-apk.yml',
  },
  ar: {
    title: 'بناء ملف APK (app-debug.apk) جاهز تلقائياً',
    desc: 'يتضمن المشروع ملف gradle.properties ومسار GitHub Actions لبناء APK مباشرة على السحابة أو عبر Android Studio.',
    cta: 'عرض build-apk.yml',
  },
  es: {
    title: 'Flujo de compilación APK (app-debug.apk) incluido',
    desc: 'Incluye gradle.properties y el workflow de GitHub Actions (.github/workflows/build-apk.yml) para compilar el APK en la nube o en Android Studio.',
    cta: 'Ver build-apk.yml',
  },
  de: {
    title: 'APK-Build-Workflow (app-debug.apk) enthalten',
    desc: 'Enthält gradle.properties und den GitHub-Actions-Workflow (.github/workflows/build-apk.yml) zum automatischen Erstellen der APK.',
    cta: 'build-apk.yml ansehen',
  },
};

export const AndroidProjectScreen: React.FC<AndroidProjectScreenProps> = ({ lang }) => {
  const t = TRANSLATIONS[lang];
  const [selectedPath, setSelectedPath] = useState<string>(
    'app/src/main/java/com/cubix/solver/config/AppConfig.kt'
  );
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const selectedFile = useMemo(
    () => ALL_FILES.find((f) => f.path === selectedPath) ?? ALL_FILES[0],
    [selectedPath]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopiedPath(selectedFile.path);
      window.setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard may be blocked in restricted iframes
    }
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const zip = new JSZip();
      for (const file of ALL_FILES) {
        zip.file(`CubixSolverAndroid/${file.path}`, file.content);
      }
      const readme = `# Cubix Solver — Android (Kotlin / Jetpack Compose / CameraX / OpenGL ES)

## Architecture Freemium Hybride (Google Play Billing + AdMob)
1. **Démarrage sans friction** : sélection de langue au premier lancement uniquement (Jetpack DataStore, détection locale système avec repli 'en'), puis accès direct au scanner / cube 3D sans compte obligatoire.
2. **Google Play Billing (\`billing-ktx\`)** : configurez dans Google Play Console le produit unique non consommable :
   - ID produit : \`pro_version_lifetime\` (achat perpétuel, synchronisé automatiquement via \`queryPurchasesAsync\`).
3. **Google AdMob (\`play-services-ads\`)** :
   - En mode **debug**, les IDs de test officiels Google AdMob sont préconfigurés automatiquement.
   - En mode **release**, renseignez dans \`local.properties\` (ou vos secrets CI) :
     - \`ADMOB_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY\`
     - \`ADMOB_BANNER_ID=ca-app-pub-XXXXXXXXXXXXXXXX/1111111111\`
     - \`ADMOB_INTERSTITIAL_ID=ca-app-pub-XXXXXXXXXXXXXXXX/2222222222\`
     - \`ADMOB_REWARDED_ID=ca-app-pub-XXXXXXXXXXXXXXXX/3333333333\`
     - \`PRIVACY_POLICY_URL=https://votre-domaine.app/privacy\`
     - \`TERMS_OF_SERVICE_URL=https://votre-domaine.app/terms\`
   - Si \`isProUser == true\`, le SDK AdMob n'est jamais initialisé (zéro requête réseau publicitaire).

## Option 1 : Générer l'APK sur GitHub Actions
1. Poussez ce dépôt sur GitHub.
2. Ouvrez l'onglet **Actions** → workflow **Build Android APK**.
3. Téléchargez l'artefact **CubixSolver-debug-apk** contenant \`app-debug.apk\`.

## Option 2 : Compiler localement avec Android Studio
1. Ouvrez le dossier \`CubixSolverAndroid/\` dans Android Studio.
2. Menu **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
`;
      zip.file('CubixSolverAndroid/README.md', readme);

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'CubixSolverAndroid-Kotlin-Compose.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  const categories: AndroidSourceFile['category'][] = [
    'gradle',
    'config',
    'domain',
    'ui',
    'resources',
  ];

  const lines = selectedFile.content.split('\n');
  const banner = APK_BANNER[lang];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Kotlin · Jetpack Compose · CameraX · OpenGL ES 2.0</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {ALL_FILES.length} {t.android.filesCount}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {t.android.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {t.android.subtitle}
          </p>
        </div>

        <button
          type="button"
          disabled={downloading}
          onClick={handleDownloadZip}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>{t.actions.downloadZip}</span>
        </button>
      </div>

      {/* APK Build Guide Strip */}
      <div className="mt-5 p-4 rounded-2xl bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
          <p className="font-semibold text-slate-900 dark:text-slate-100">{banner.title}</p>
          <p>{banner.desc}</p>
        </div>
        <button
          type="button"
          onClick={() => setSelectedPath('.github/workflows/build-apk.yml')}
          className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          {banner.cta}
        </button>
      </div>

      {/* File Tree + Code Viewer */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100 pb-2 border-b border-slate-100 dark:border-slate-800">
            <FolderTree className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>{t.android.treeTitle}</span>
          </div>

          <div className="space-y-4">
            {categories.map((cat) => {
              const group = ALL_FILES.filter((f) => f.category === cat);
              return (
                <div key={cat} className="space-y-1">
                  <div className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 px-2">
                    {CATEGORY_LABELS[cat][lang]}
                  </div>
                  {group.map((file) => {
                    const fileName = file.path.split('/').pop() ?? file.path;
                    const active = file.path === selectedFile.path;
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => setSelectedPath(file.path)}
                        className={`w-full text-start px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-xs transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-semibold'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-70" />
                        <span dir="ltr" className="truncate font-mono">
                          {fileName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Source Code Panel (always LTR for code readability) */}
        <section className="lg:col-span-8 bg-white dark:bg-[#131822] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div dir="ltr" className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {selectedFile.path}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'fr' ? selectedFile.summaryFr : selectedFile.summaryEn}
              </p>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedPath === selectedFile.path ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{t.actions.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{t.actions.copyFile}</span>
                </>
              )}
            </button>
          </div>

          <div dir="ltr" className="bg-[#0D1117] text-slate-100 overflow-x-auto max-h-[640px] timeline-scroll">
            <pre className="p-4 text-[12px] leading-relaxed font-mono">
              {lines.map((line, i) => (
                <div key={i} className="table-row">
                  <span className="table-cell pr-4 text-right select-none text-slate-600 tabular-nums w-10">
                    {i + 1}
                  </span>
                  <span className="table-cell whitespace-pre">{line}</span>
                </div>
              ))}
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
};
