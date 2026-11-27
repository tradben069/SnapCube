import { FaceCode } from '../config/appConfig';

export type Language = 'fr' | 'en' | 'ar' | 'es' | 'de';

export interface LanguageMeta {
  code: Language;
  nativeName: string;
  dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LANGUAGES: readonly LanguageMeta[] = [
  { code: 'fr', nativeName: 'Français', dir: 'ltr' },
  { code: 'en', nativeName: 'English', dir: 'ltr' },
  { code: 'ar', nativeName: 'العربية', dir: 'rtl' },
  { code: 'es', nativeName: 'Español', dir: 'ltr' },
  { code: 'de', nativeName: 'Deutsch', dir: 'ltr' },
];

export function isRtlLanguage(lang: Language): boolean {
  return lang === 'ar';
}

interface TranslationBundle {
  brand: string;
  colorNames: Record<FaceCode, string>;
  faceTitles: Record<FaceCode, string>;
  nextTurnCoach: Record<FaceCode, string>;
  auth: {
    title: string;
    subtitle: string;
    signInGoogle: string;
    continueGuest: string;
    signOut: string;
    guestBadge: string;
    accountLabel: string;
    savedSolves: string;
    noSavedSolves: string;
    authError: string;
    switchAccount: string;
  };
  nav: {
    scanner: string;
    validation: string;
    solver3d: string;
    android: string;
  };
  actions: {
    demoMode: string;
    demoModeLong: string;
    themeLight: string;
    themeDark: string;
    solveCube: string;
    solving: string;
    validateState: string;
    captureFace: string;
    importGallery: string;
    importBatch: string;
    simulateFace: string;
    loadSolved: string;
    randomScramble: string;
    play: string;
    pause: string;
    prevMove: string;
    nextMove: string;
    restart: string;
    copyFile: string;
    copied: string;
    downloadZip: string;
    hideControls: string;
    showControls: string;
    recalibrateCenters: string;
    rotateFace90: string;
  };
  scanner: {
    title: string;
    subtitle: string;
    modeCamera: string;
    modeGallery: string;
    faceProgress: string;
    cameraUnavailable: string;
    enableCamera: string;
    livePreviewLabel: string;
    deltaEConfidence: string;
    galleryPrompt: string;
    galleryHint: string;
    allCaptured: string;
    skipToValidation: string;
    watermarkGuide: string;
    keepTopColor: string;
    nextStepHint: string;
    calibratedTag: string;
  };
  validation: {
    title: string;
    subtitle: string;
    paletteTitle: string;
    centerHint: string;
    integrityTitle: string;
    validCube: string;
    invalidCube: string;
    exactErrorsTitle: string;
    rotateHint: string;
    checks: {
      counts: string;
      centers: string;
      corners: string;
      edges: string;
      parity: string;
    };
    errors: {
      tooMany: string;
      tooFew: string;
      duplicateCenter: string;
      invalidCorner: string;
      cornerTwist: string;
      invalidEdge: string;
      edgeFlip: string;
      permutationParity: string;
    };
    stateStringLabel: string;
    alreadySolved: string;
  };
  player: {
    dragHint: string;
    remainingMoves: string;
    completed: string;
    readyToStart: string;
    currentMove: string;
    nextUp: string;
    speedLabel: string;
    slowHint: string;
    fastHint: string;
    timelineTitle: string;
    emptyTitle: string;
    emptyDesc: string;
    scrambleApplied: string;
    views: { iso: string; front: string; back: string };
  };
  android: {
    title: string;
    subtitle: string;
    filesCount: string;
    treeTitle: string;
  };
}

export const TRANSLATIONS: Record<Language, TranslationBundle> = {
  fr: {
    brand: 'Cubix Studio',
    colorNames: { U: 'Blanc', R: 'Rouge', F: 'Vert', D: 'Jaune', L: 'Orange', B: 'Bleu' },
    faceTitles: {
      F: 'Face Verte (Avant)',
      R: 'Face Rouge (Droite)',
      B: 'Face Bleue (Arrière)',
      L: 'Face Orange (Gauche)',
      U: 'Face Blanche (Haut)',
      D: 'Face Jaune (Bas)',
    },
    nextTurnCoach: {
      F: 'Commencez face Verte vers la caméra, Blanc en haut. Après capture, pivotez le cube de 90° vers la gauche pour la face Rouge.',
      R: 'Gardez le Blanc en haut. Après capture, pivotez encore de 90° vers la gauche pour la face Bleue.',
      B: 'Gardez le Blanc en haut. Après capture, pivotez encore de 90° vers la gauche pour la face Orange.',
      L: 'Gardez le Blanc en haut. Après capture, revenez sur le Vert puis inclinez le cube vers vous pour montrer la face Blanche.',
      U: 'Alignez le Bleu en haut et le Vert en bas. Après capture, basculez le cube de 180° pour montrer la face Jaune.',
      D: 'Alignez le Vert en haut et le Bleu en bas. Dernière face avant validation et correction finale !',
    },
    auth: {
      title: 'Bienvenue sur Cubix Studio',
      subtitle: 'Connectez-vous pour synchroniser votre langue, thème et historique de résolutions 3D, ou continuez directement en mode invité.',
      signInGoogle: 'Continuer avec Google',
      continueGuest: 'Continuer sans compte (Invité)',
      signOut: 'Déconnexion',
      guestBadge: 'Invité',
      accountLabel: 'Compte',
      savedSolves: 'Résolutions enregistrées',
      noSavedSolves: 'Aucune résolution sauvegardée.',
      authError: 'Connexion annulée ou bloquée par le navigateur. Réessayez ou utilisez le mode invité.',
      switchAccount: 'Connexion',
    },
    nav: {
      scanner: 'Scanner',
      validation: 'Validation',
      solver3d: 'Résolution 3D',
      android: 'Code Android',
    },
    actions: {
      demoMode: 'Mode Démo',
      demoModeLong: 'Mode Démo (Mélange aléatoire)',
      themeLight: 'Clair',
      themeDark: 'Sombre',
      solveCube: 'Calculer la solution',
      solving: 'Résolution Kociemba...',
      validateState: 'Ajuster et valider',
      captureFace: 'Capturer cette face',
      importGallery: 'Importer une photo',
      importBatch: 'Importer 6 photos',
      simulateFace: 'Simuler face',
      loadSolved: 'Cube résolu',
      randomScramble: 'Mélange aléatoire',
      play: 'Lecture',
      pause: 'Pause',
      prevMove: 'Précédent',
      nextMove: 'Suivant',
      restart: 'Recommencer',
      copyFile: 'Copier',
      copied: 'Copié',
      downloadZip: 'Télécharger le projet (.zip)',
      hideControls: 'Masquer contrôles',
      showControls: 'Afficher contrôles',
      recalibrateCenters: 'Recalibrer avec mes 6 centres',
      rotateFace90: 'Pivoter 90°',
    },
    scanner: {
      title: 'Capture guidée des 6 faces',
      subtitle: 'Alignez votre cube physique avec le filigrane coloré et les 4 bordures voisines, sans vous soucier des notations.',
      modeCamera: 'Caméra en direct',
      modeGallery: 'Galerie photo',
      faceProgress: 'Faces capturées',
      cameraUnavailable: 'Caméra indisponible ou permission refusée. Utilisez la galerie photo, la simulation ou le Mode Démo.',
      enableCamera: 'Activer la caméra',
      livePreviewLabel: 'Aperçu détecté (CIELAB)',
      deltaEConfidence: 'Écart ΔE',
      galleryPrompt: 'Importez une photo de la',
      galleryHint: 'Les 9 cases centrales sont calibrées automatiquement selon l’éclairage de votre pièce.',
      allCaptured: 'Les 6 faces sont capturées et calibrées ! Ajustez si besoin puis validez.',
      skipToValidation: 'Ajuster les faces',
      watermarkGuide: 'Guide visuel en filigrane',
      keepTopColor: 'Bordure supérieure',
      nextStepHint: 'Comment tourner le cube',
      calibratedTag: 'Calibré sur vos 6 centres',
    },
    validation: {
      title: 'Ajustement des faces & validation',
      subtitle: 'Touchez une couleur dans la palette puis cliquez sur une case à corriger. Si une face a été scannée tournée, pivotez-la en un clic.',
      paletteTitle: 'Palette de correction',
      centerHint: 'Les 6 cases centrales identifient chaque face.',
      integrityTitle: 'Diagnostic mathématique',
      validCube: 'Cube valide et prêt à résoudre',
      invalidCube: 'Erreur détectée — voir le détail ci-dessous',
      exactErrorsTitle: 'Erreurs précises à corriger',
      rotateHint: 'Astuce : si toutes les couleurs semblent justes, une face a peut-être été scannée tournée de 90°.',
      checks: {
        counts: '9 cases par couleur (54 au total)',
        centers: '6 centres uniques',
        corners: 'Orientation et unicité des 8 coins',
        edges: 'Orientation et unicité des 12 arêtes',
        parity: 'Parité globale (coins = arêtes)',
      },
      errors: {
        tooMany: 'en trop',
        tooFew: 'manquante(s)',
        duplicateCenter: 'Deux faces ont le même centre : vérifiez la case centrale de chaque face.',
        invalidCorner: 'Coin impossible ou en double (surligné en rouge) : vérifiez les 3 faces de ce coin.',
        cornerTwist: 'Un coin est mal orienté (parité coins ≠ 0 mod 3). Vérifiez si une face a été pivotée.',
        invalidEdge: 'Arête impossible ou en double (surlignée en rouge) : vérifiez les 2 stickers de cette arête.',
        edgeFlip: 'Une arête est inversée (parité arêtes impaire). Vérifiez les couleurs d’une arête.',
        permutationParity: 'Deux pièces sont échangées (parité coins ≠ arêtes). Vérifiez 2 stickers inversés ou pivotez une face.',
      },
      stateStringLabel: 'État Singmaster (54 caractères)',
      alreadySolved: 'Ce cube est déjà résolu !',
    },
    player: {
      dragHint: 'Glissez pour pivoter le cube · Molette ou pincement pour zoomer',
      remainingMoves: 'Mouvements restants',
      completed: 'Cube résolu !',
      readyToStart: 'Prêt à démarrer',
      currentMove: 'Mouvement en cours',
      nextUp: 'Prochain mouvement',
      speedLabel: 'Vitesse',
      slowHint: 'Lent',
      fastHint: 'Rapide',
      timelineTitle: 'Frise chronologique',
      emptyTitle: 'Aucune solution active',
      emptyDesc: 'Lancez le Mode Démo ou scannez votre cube pour démarrer la résolution 3D.',
      scrambleApplied: 'Mélange',
      views: { iso: 'Isométrique', front: 'Avant', back: 'Arrière' },
    },
    android: {
      title: 'Projet Android Studio complet (Kotlin / Jetpack Compose)',
      subtitle: 'Authentification, 5 langues avec RTL arabe, filigrane visuel CameraX, calibration 6 centres CIELAB, diagnostic précis et OpenGL ES 2.0.',
      filesCount: 'fichiers prêts à compiler',
      treeTitle: 'Arborescence Android',
    },
  },
  en: {
    brand: 'Cubix Studio',
    colorNames: { U: 'White', R: 'Red', F: 'Green', D: 'Yellow', L: 'Orange', B: 'Blue' },
    faceTitles: {
      F: 'Green Face (Front)',
      R: 'Red Face (Right)',
      B: 'Blue Face (Back)',
      L: 'Orange Face (Left)',
      U: 'White Face (Top)',
      D: 'Yellow Face (Bottom)',
    },
    nextTurnCoach: {
      F: 'Start with Green facing the camera, White on top. Next, rotate the cube 90° left to show the Red face.',
      R: 'Keep White on top. After capturing, rotate 90° left again to show the Blue face.',
      B: 'Keep White on top. After capturing, rotate 90° left again to show the Orange face.',
      L: 'Keep White on top. After capturing, return to Green and tilt the cube down toward you to show the White face.',
      U: 'Keep Blue at top and Green at bottom. After capturing, flip the cube 180° upward to show the Yellow face.',
      D: 'Keep Green at top and Blue at bottom. Final face before validation and adjustment!',
    },
    auth: {
      title: 'Welcome to Cubix Studio',
      subtitle: 'Sign in to sync your language, theme, and 3D solve history across sessions, or jump straight in as a guest.',
      signInGoogle: 'Continue with Google',
      continueGuest: 'Continue as Guest',
      signOut: 'Sign Out',
      guestBadge: 'Guest',
      accountLabel: 'Account',
      savedSolves: 'Saved solves',
      noSavedSolves: 'No saved solves yet.',
      authError: 'Sign-in was cancelled or blocked by your browser. Try again or continue as guest.',
      switchAccount: 'Sign In',
    },
    nav: {
      scanner: 'Scanner',
      validation: 'Validation',
      solver3d: '3D Solver',
      android: 'Android Code',
    },
    actions: {
      demoMode: 'Demo Mode',
      demoModeLong: 'Demo Mode (Random Scramble)',
      themeLight: 'Light',
      themeDark: 'Dark',
      solveCube: 'Compute Solution',
      solving: 'Solving with Kociemba...',
      validateState: 'Adjust & Validate',
      captureFace: 'Capture Face',
      importGallery: 'Import Photo',
      importBatch: 'Import 6 Photos',
      simulateFace: 'Simulate Face',
      loadSolved: 'Solved Cube',
      randomScramble: 'Random Scramble',
      play: 'Play',
      pause: 'Pause',
      prevMove: 'Previous',
      nextMove: 'Next',
      restart: 'Restart',
      copyFile: 'Copy',
      copied: 'Copied',
      downloadZip: 'Download Project (.zip)',
      hideControls: 'Hide Controls',
      showControls: 'Show Controls',
      recalibrateCenters: 'Recalibrate from 6 Centers',
      rotateFace90: 'Rotate 90°',
    },
    scanner: {
      title: 'Guided 6-Face Capture',
      subtitle: 'Align your physical cube with the translucent cube watermark and 4 colored edge guides—no notation required.',
      modeCamera: 'Live Camera',
      modeGallery: 'Photo Gallery',
      faceProgress: 'Captured faces',
      cameraUnavailable: 'Camera unavailable or permission denied. Use Photo Gallery, face simulation, or Demo Mode.',
      enableCamera: 'Enable Camera',
      livePreviewLabel: 'Detected Preview (CIELAB)',
      deltaEConfidence: 'Avg ΔE',
      galleryPrompt: 'Import photo for',
      galleryHint: 'All 9 stickers are automatically calibrated to your real cube lighting.',
      allCaptured: 'All 6 faces captured and calibrated! Review and adjust any color before solving.',
      skipToValidation: 'Adjust Faces',
      watermarkGuide: 'Visual Watermark Guide',
      keepTopColor: 'Top edge neighbor',
      nextStepHint: 'How to turn the cube',
      calibratedTag: 'Calibrated to your 6 centers',
    },
    validation: {
      title: 'Face Adjustment & Validation',
      subtitle: 'Select a color from the palette and tap any sticker to correct it. If a face was scanned sideways, rotate it 90° in one tap.',
      paletteTitle: 'Correction Palette',
      centerHint: 'The 6 center stickers anchor each face.',
      integrityTitle: 'Mathematical Diagnostics',
      validCube: 'Cube is mathematically valid and ready to solve',
      invalidCube: 'Error detected — see exact details below',
      exactErrorsTitle: 'Exact Errors to Fix',
      rotateHint: 'Tip: if every sticker color matches reality, one face may have been scanned rotated 90°.',
      checks: {
        counts: '9 stickers per color (54 total)',
        centers: '6 unique center stickers',
        corners: '8 corners orientation & uniqueness',
        edges: '12 edges orientation & uniqueness',
        parity: 'Global permutation parity (corners = edges)',
      },
      errors: {
        tooMany: 'too many',
        tooFew: 'missing',
        duplicateCenter: 'Two faces share the same center sticker. Check every face center.',
        invalidCorner: 'Impossible or duplicate corner (highlighted in red): inspect all 3 faces meeting at this corner.',
        cornerTwist: 'One corner is twisted (corner parity ≠ 0 mod 3). Check if a face was scanned rotated.',
        invalidEdge: 'Impossible or duplicate edge (highlighted in red): inspect both stickers of this edge.',
        edgeFlip: 'One edge is flipped (odd edge parity). Check the two colors on an edge piece.',
        permutationParity: 'Two pieces are swapped (corner parity ≠ edge parity). Check swapped stickers or rotated face.',
      },
      stateStringLabel: 'Singmaster State (54 chars)',
      alreadySolved: 'This cube is already solved.',
    },
    player: {
      dragHint: 'Drag to orbit freely · Scroll or pinch to zoom',
      remainingMoves: 'Remaining moves',
      completed: 'Cube Solved!',
      readyToStart: 'Ready to begin',
      currentMove: 'Current move',
      nextUp: 'Next move',
      speedLabel: 'Speed',
      slowHint: 'Slow',
      fastHint: 'Fast',
      timelineTitle: 'Move Timeline',
      emptyTitle: 'No active solution',
      emptyDesc: 'Launch Demo Mode or scan your cube to animate the optimal 3D solution.',
      scrambleApplied: 'Scramble',
      views: { iso: 'Isometric', front: 'Front', back: 'Back' },
    },
    android: {
      title: 'Complete Android Studio Project (Kotlin / Jetpack Compose)',
      subtitle: 'Login screen, 5 languages with native Arabic RTL, CameraX visual cube watermark, 6-center CIELAB calibration, exact error diagnostics, and OpenGL ES 2.0.',
      filesCount: 'compilable files',
      treeTitle: 'Android Project Tree',
    },
  },
  ar: {
    brand: 'كيوبيكس ستوديو',
    colorNames: { U: 'أبيض', R: 'أحمر', F: 'أخضر', D: 'أصفر', L: 'برتقالي', B: 'أزرق' },
    faceTitles: {
      F: 'الوجه الأخضر (الأمامي)',
      R: 'الوجه الأحمر (الأيمن)',
      B: 'الوجه الأزرق (الخلفي)',
      L: 'الوجه البرتقالي (الأيسر)',
      U: 'الوجه الأبيض (العلوي)',
      D: 'الوجه الأصفر (السفلي)',
    },
    nextTurnCoach: {
      F: 'ابدأ بالوجه الأخضر أمام الكاميرا والأبيض في الأعلى. بعد الالتقاط، أدر المكعب 90° يساراً لإظهار الوجه الأحمر.',
      R: 'حافظ على الأبيض في الأعلى. بعد الالتقاط، أدر المكعب 90° يساراً مرة أخرى لإظهار الوجه الأزرق.',
      B: 'حافظ على الأبيض في الأعلى. بعد الالتقاط، أدر المكعب 90° يساراً لإظهار الوجه البرتقالي.',
      L: 'حافظ على الأبيض في الأعلى. بعد الالتقاط، عُد للأخضر ثم أمِل المكعب نحوك لإظهار الوجه الأبيض.',
      U: 'اجعل الأزرق في الأعلى والأخضر في الأسفل. بعد الالتقاط، اقلب المكعب 180° للأعلى لإظهار الوجه الأصفر.',
      D: 'اجعل الأخضر في الأعلى والأزرق في الأسفل. هذا آخر وجه قبل التحقق والتعديل النهائي!',
    },
    auth: {
      title: 'مرحباً بك في كيوبيكس ستوديو',
      subtitle: 'سجّل الدخول لمزامنة لغتك ومظهر التطبيق وسجل الحلول ثلاثية الأبعاد، أو ابدأ مباشرة كضيف.',
      signInGoogle: 'المتابعة باستخدام Google',
      continueGuest: 'المتابعة كضيف',
      signOut: 'تسجيل الخروج',
      guestBadge: 'ضيف',
      accountLabel: 'الحساب',
      savedSolves: 'الحلول المحفوظة',
      noSavedSolves: 'لا توجد حلول محفوظة بعد.',
      authError: 'تم إلغاء تسجيل الدخول أو حظره من المتصفح. حاول مجدداً أو تابع كضيف.',
      switchAccount: 'تسجيل الدخول',
    },
    nav: {
      scanner: 'الماسح',
      validation: 'التحقق',
      solver3d: 'الحل 3D',
      android: 'كود أندرويد',
    },
    actions: {
      demoMode: 'وضع تجريبي',
      demoModeLong: 'وضع تجريبي (خلط عشوائي)',
      themeLight: 'فاتح',
      themeDark: 'داكن',
      solveCube: 'حساب الحل الأمثل',
      solving: 'جاري الحل...',
      validateState: 'تعديل وتحقق',
      captureFace: 'التقاط هذا الوجه',
      importGallery: 'استيراد صورة',
      importBatch: 'استيراد 6 صور',
      simulateFace: 'محاكاة الوجه',
      loadSolved: 'مكعب محلول',
      randomScramble: 'خلط عشوائي',
      play: 'تشغيل',
      pause: 'إيقاف مؤقت',
      prevMove: 'السابق',
      nextMove: 'التالي',
      restart: 'إعادة',
      copyFile: 'نسخ',
      copied: 'تم النسخ',
      downloadZip: 'تحميل مشروع أندرويد (.zip)',
      hideControls: 'إخفاء التحكم',
      showControls: 'إظهار التحكم',
      recalibrateCenters: 'إعادة المعايرة بالمراكز الستة',
      rotateFace90: 'تدوير 90°',
    },
    scanner: {
      title: 'التقاط موجّه للأوجه الستة',
      subtitle: 'طابق مكعبك الحقيقي مع العلامة المائية المرئية للمكعب والحواف الملونة الأربعة دون الحاجة للرموز.',
      modeCamera: 'الكاميرا المباشرة',
      modeGallery: 'معرض الصور',
      faceProgress: 'الأوجه الملتقطة',
      cameraUnavailable: 'الكاميرا غير متاحة أو تم رفض الإذن. استخدم معرض الصور أو المحاكاة أو الوضع التجريبي.',
      enableCamera: 'تفعيل الكاميرا',
      livePreviewLabel: 'المعاينة المكتشفة (CIELAB)',
      deltaEConfidence: 'متوسط ΔE',
      galleryPrompt: 'اختر صورة للوجه',
      galleryHint: 'تتم معايرة المربعات التسعة تلقائياً حسب إضاءة غرفتك الحقيقية.',
      allCaptured: 'تم التقاط ومعايرة جميع الأوجه الستة! يمكنك تعديل أي لون ثم التحقق.',
      skipToValidation: 'تعديل الأوجه',
      watermarkGuide: 'دليل العلامة المائية',
      keepTopColor: 'اللون العلوي المجاور',
      nextStepHint: 'كيف تدير المكعب',
      calibratedTag: 'معاير على مراكز مكعبك الستة',
    },
    validation: {
      title: 'تعديل الأوجه والتحقق الرياضي',
      subtitle: 'اختر لوناً من اللوحة ثم انقر على أي مربع لتصحيحه. إذا التقطت وجهاً مقلوباً يمكنك تدويره 90° بنقرة واحدة.',
      paletteTitle: 'لوحة تصحيح الألوان',
      centerHint: 'المراكز الستة تحدد هوية كل وجه.',
      integrityTitle: 'التشخيص الرياضي الدقيق',
      validCube: 'المكعب صحيح رياضياً وجاهز للحل',
      invalidCube: 'تم اكتشاف خطأ — راجع التفاصيل الدقيقة أدناه',
      exactErrorsTitle: 'الأخطاء الدقيقة المطلوب تصحيحها',
      rotateHint: 'نصيحة: إذا بدت كل الألوان مطابقة للواقع، فربما تم مسح أحد الأوجه مدوّراً بزاوية 90°.',
      checks: {
        counts: '9 مربعات لكل لون (54 إجمالاً)',
        centers: '6 مراكز فريدة',
        corners: 'اتجاه وتفرد الزوايا الثماني',
        edges: 'اتجاه وتفرد الحواف الاثنتي عشرة',
        parity: 'التكافؤ الرياضي العام (الزوايا = الحواف)',
      },
      errors: {
        tooMany: 'زائد',
        tooFew: 'ناقص',
        duplicateCenter: 'يوجد وجهان بنفس لون المركز: تحقق من المربع الأوسط في كل وجه.',
        invalidCorner: 'زاوية مستحيلة أو مكررة (محددة بالأحمر): راجع الأوجه الثلاثة لهذه الزاوية.',
        cornerTwist: 'توجد زاوية ملتوية بشكل غير صحيح (مجموع الزوايا ≠ 0 mod 3). تحقق من تدوير أحد الأوجه.',
        invalidEdge: 'حافة مستحيلة أو مكررة (محددة بالأحمر): راجع لوني هذه الحافة.',
        edgeFlip: 'توجد حافة مقلوبة (تكافؤ الحواف فردي). راجع لوني الحافة.',
        permutationParity: 'قطعتان متبادلتان بشكل مستحيل (تكافؤ الزوايا ≠ الحواف). راجع تبديل لونين أو تدوير وجه.',
      },
      stateStringLabel: 'سلسلة الحالة (54 حرفاً)',
      alreadySolved: 'هذا المكعب محلول بالفعل!',
    },
    player: {
      dragHint: 'اسحب لتدوير المكعب بحرية · مرر للتكبير والتصغير',
      remainingMoves: 'الحركات المتبقية',
      completed: 'تم حل المكعب!',
      readyToStart: 'جاهز للبدء',
      currentMove: 'الحركة الحالية',
      nextUp: 'الحركة التالية',
      speedLabel: 'السرعة',
      slowHint: 'بطيء',
      fastHint: 'سريع',
      timelineTitle: 'الخط الزمني للحركات',
      emptyTitle: 'لا يوجد حل نشط',
      emptyDesc: 'شغّل الوضع التجريبي أو امسح مكعبك لبدء التحريك ثلاثي الأبعاد.',
      scrambleApplied: 'الخلط',
      views: { iso: 'منظوري', front: 'أمامي', back: 'خلفي' },
    },
    android: {
      title: 'مشروع Android Studio الكامل (Kotlin / Jetpack Compose)',
      subtitle: 'شاشة تسجيل دخول، 5 لغات مع دعم كامل للغة العربية RTL، علامة مائية مرئية في CameraX، معايرة المراكز الستة وتشخيص دقيق للأخطاء.',
      filesCount: 'ملفاً جاهزاً للبناء',
      treeTitle: 'هيكل مشروع أندرويد',
    },
  },
  es: {
    brand: 'Cubix Studio',
    colorNames: { U: 'Blanco', R: 'Rojo', F: 'Verde', D: 'Amarillo', L: 'Naranja', B: 'Azul' },
    faceTitles: {
      F: 'Cara Verde (Frontal)',
      R: 'Cara Roja (Derecha)',
      B: 'Cara Azul (Trasera)',
      L: 'Cara Naranja (Izquierda)',
      U: 'Cara Blanca (Superior)',
      D: 'Cara Amarilla (Inferior)',
    },
    nextTurnCoach: {
      F: 'Empieza con la cara Verde frente a la cámara y Blanco arriba. Luego gira el cubo 90° a la izquierda para mostrar Rojo.',
      R: 'Mantén el Blanco arriba. Después gira 90° a la izquierda para mostrar la cara Azul.',
      B: 'Mantén el Blanco arriba. Después gira 90° a la izquierda para mostrar la cara Naranja.',
      L: 'Mantén el Blanco arriba. Vuelve al Verde e inclina el cubo hacia ti para mostrar la cara Blanca.',
      U: 'Azul arriba y Verde abajo. Luego gira el cubo 180° hacia arriba para mostrar la cara Amarilla.',
      D: 'Verde arriba y Azul abajo. ¡Última cara antes de ajustar y validar!',
    },
    auth: {
      title: 'Bienvenido a Cubix Studio',
      subtitle: 'Inicia sesión para guardar tu idioma, tema e historial 3D, o entra directamente como invitado.',
      signInGoogle: 'Continuar con Google',
      continueGuest: 'Continuar como invitado',
      signOut: 'Cerrar sesión',
      guestBadge: 'Invitado',
      accountLabel: 'Cuenta',
      savedSolves: 'Soluciones guardadas',
      noSavedSolves: 'Aún no hay soluciones guardadas.',
      authError: 'Inicio de sesión cancelado o bloqueado. Reintenta o continúa como invitado.',
      switchAccount: 'Iniciar sesión',
    },
    nav: {
      scanner: 'Escáner',
      validation: 'Validación',
      solver3d: 'Solución 3D',
      android: 'Código Android',
    },
    actions: {
      demoMode: 'Modo Demo',
      demoModeLong: 'Modo Demo (Mezcla aleatoria)',
      themeLight: 'Claro',
      themeDark: 'Oscuro',
      solveCube: 'Calcular solución',
      solving: 'Resolviendo...',
      validateState: 'Ajustar y validar',
      captureFace: 'Capturar cara',
      importGallery: 'Importar foto',
      importBatch: 'Importar 6 fotos',
      simulateFace: 'Simular cara',
      loadSolved: 'Cubo resuelto',
      randomScramble: 'Mezcla aleatoria',
      play: 'Reproducir',
      pause: 'Pausar',
      prevMove: 'Anterior',
      nextMove: 'Siguiente',
      restart: 'Reiniciar',
      copyFile: 'Copiar',
      copied: 'Copiado',
      downloadZip: 'Descargar proyecto (.zip)',
      hideControls: 'Ocultar controles',
      showControls: 'Mostrar controles',
      recalibrateCenters: 'Recalibrar con mis 6 centros',
      rotateFace90: 'Girar 90°',
    },
    scanner: {
      title: 'Captura guiada de las 6 caras',
      subtitle: 'Alinea tu cubo real con la marca de agua visual y los 4 bordes de color vecinos, sin letras confusas.',
      modeCamera: 'Cámara en vivo',
      modeGallery: 'Galería',
      faceProgress: 'Caras capturadas',
      cameraUnavailable: 'Cámara no disponible o permiso denegado. Usa la galería, simulación o Modo Demo.',
      enableCamera: 'Activar cámara',
      livePreviewLabel: 'Vista detectada (CIELAB)',
      deltaEConfidence: 'Media ΔE',
      galleryPrompt: 'Importa una foto de la',
      galleryHint: 'Las 9 casillas se calibran automáticamente con la luz de tu entorno.',
      allCaptured: '¡Las 6 caras están capturadas y calibradas! Ajusta cualquier color antes de validar.',
      skipToValidation: 'Ajustar caras',
      watermarkGuide: 'Guía visual en marca de agua',
      keepTopColor: 'Color superior vecino',
      nextStepHint: 'Cómo girar el cubo',
      calibratedTag: 'Calibrado con tus 6 centros',
    },
    validation: {
      title: 'Ajuste de caras y validación',
      subtitle: 'Elige un color de la paleta y toca cualquier casilla para corregirla. Si una cara quedó girada, rótala 90° en un toque.',
      paletteTitle: 'Paleta de corrección',
      centerHint: 'Los 6 centros definen la identidad de cada cara.',
      integrityTitle: 'Diagnóstico matemático',
      validCube: 'Cubo matemáticamente válido y listo',
      invalidCube: 'Error detectado — revisa el detalle abajo',
      exactErrorsTitle: 'Errores exactos a corregir',
      rotateHint: 'Consejo: si los colores coinciden con la realidad, es posible que una cara se haya escaneado girada 90°.',
      checks: {
        counts: '9 casillas por color (54 total)',
        centers: '6 centros únicos',
        corners: 'Orientación y unicidad de las 8 esquinas',
        edges: 'Orientación y unicidad de las 12 aristas',
        parity: 'Paridad global (esquinas = aristas)',
      },
      errors: {
        tooMany: 'de más',
        tooFew: 'faltante(s)',
        duplicateCenter: 'Dos caras tienen el mismo centro: revisa el centro de cada cara.',
        invalidCorner: 'Esquina imposible o duplicada (marcada en rojo): revisa las 3 caras de esta esquina.',
        cornerTwist: 'Una esquina está girada de forma imposible (paridad ≠ 0 mod 3). Revisa si alguna cara está rotada.',
        invalidEdge: 'Arista imposible o duplicada (marcada en rojo): revisa los 2 colores de esta arista.',
        edgeFlip: 'Una arista está volteada (paridad impar). Revisa los 2 stickers de esa arista.',
        permutationParity: 'Dos piezas están intercambiadas (paridad esquinas ≠ aristas). Revisa colores o gira una cara.',
      },
      stateStringLabel: 'Cadena Singmaster (54 caracteres)',
      alreadySolved: '¡Este cubo ya está resuelto!',
    },
    player: {
      dragHint: 'Arrastra para rotar el cubo · Pellizca o usa la rueda para zoom',
      remainingMoves: 'Movimientos restantes',
      completed: '¡Cubo resuelto!',
      readyToStart: 'Listo para iniciar',
      currentMove: 'Movimiento actual',
      nextUp: 'Siguiente movimiento',
      speedLabel: 'Velocidad',
      slowHint: 'Lento',
      fastHint: 'Rápido',
      timelineTitle: 'Línea de tiempo',
      emptyTitle: 'Sin solución activa',
      emptyDesc: 'Inicia el Modo Demo o escanea tu cubo para animar la solución 3D.',
      scrambleApplied: 'Mezcla',
      views: { iso: 'Isométrica', front: 'Frente', back: 'Atrás' },
    },
    android: {
      title: 'Proyecto Android Studio completo (Kotlin / Jetpack Compose)',
      subtitle: 'Pantalla de acceso, 5 idiomas con RTL árabe, marca de agua visual CameraX, calibración de 6 centros y OpenGL ES 2.0.',
      filesCount: 'archivos compilables',
      treeTitle: 'Estructura Android',
    },
  },
  de: {
    brand: 'Cubix Studio',
    colorNames: { U: 'Weiß', R: 'Rot', F: 'Grün', D: 'Gelb', L: 'Orange', B: 'Blau' },
    faceTitles: {
      F: 'Grüne Seite (Vorne)',
      R: 'Rote Seite (Rechts)',
      B: 'Blaue Seite (Hinten)',
      L: 'Orangene Seite (Links)',
      U: 'Weiße Seite (Oben)',
      D: 'Gelbe Seite (Unten)',
    },
    nextTurnCoach: {
      F: 'Starte mit Grün zur Kamera und Weiß oben. Drehe den Würfel danach 90° nach links für Rot.',
      R: 'Weiß bleibt oben. Drehe danach erneut 90° nach links für die blaue Seite.',
      B: 'Weiß bleibt oben. Drehe danach erneut 90° nach links für die orangene Seite.',
      L: 'Weiß bleibt oben. Zurück zu Grün, dann den Würfel zu dir kippen für die weiße Seite.',
      U: 'Blau oben, Grün unten. Danach um 180° nach oben kippen für die gelbe Seite.',
      D: 'Grün oben, Blau unten. Letzte Seite vor Prüfung und Feinkorrektur!',
    },
    auth: {
      title: 'Willkommen bei Cubix Studio',
      subtitle: 'Melde dich an, um Sprache, Design und deinen 3D-Lösungsverlauf zu speichern, oder starte direkt als Gast.',
      signInGoogle: 'Mit Google fortfahren',
      continueGuest: 'Als Gast fortfahren',
      signOut: 'Abmelden',
      guestBadge: 'Gast',
      accountLabel: 'Konto',
      savedSolves: 'Gespeicherte Lösungen',
      noSavedSolves: 'Noch keine Lösungen gespeichert.',
      authError: 'Anmeldung abgebrochen oder blockiert. Erneut versuchen oder als Gast fortfahren.',
      switchAccount: 'Anmelden',
    },
    nav: {
      scanner: 'Scanner',
      validation: 'Prüfung',
      solver3d: '3D-Löser',
      android: 'Android-Code',
    },
    actions: {
      demoMode: 'Demo-Modus',
      demoModeLong: 'Demo-Modus (Zufallsmischung)',
      themeLight: 'Hell',
      themeDark: 'Dunkel',
      solveCube: 'Lösung berechnen',
      solving: 'Berechne Lösung...',
      validateState: 'Anpassen & prüfen',
      captureFace: 'Seite erfassen',
      importGallery: 'Foto importieren',
      importBatch: '6 Fotos importieren',
      simulateFace: 'Seite simulieren',
      loadSolved: 'Gelöster Würfel',
      randomScramble: 'Zufallsmischung',
      play: 'Start',
      pause: 'Pause',
      prevMove: 'Zurück',
      nextMove: 'Weiter',
      restart: 'Neustart',
      copyFile: 'Kopieren',
      copied: 'Kopiert',
      downloadZip: 'Projekt herunterladen (.zip)',
      hideControls: 'Steuerung ausblenden',
      showControls: 'Steuerung einblenden',
      recalibrateCenters: 'Mit 6 Zentren neu kalibrieren',
      rotateFace90: '90° drehen',
    },
    scanner: {
      title: 'Geführte 6-Seiten-Erfassung',
      subtitle: 'Richte deinen echten Würfel am visuellen Wasserzeichen und den 4 farbigen Randhilfen aus.',
      modeCamera: 'Live-Kamera',
      modeGallery: 'Fotogalerie',
      faceProgress: 'Erfasste Seiten',
      cameraUnavailable: 'Kamera nicht verfügbar oder Zugriff verweigert. Nutze Galerie, Simulation oder Demo-Modus.',
      enableCamera: 'Kamera aktivieren',
      livePreviewLabel: 'Erkannte Vorschau (CIELAB)',
      deltaEConfidence: 'Ø ΔE',
      galleryPrompt: 'Foto wählen für',
      galleryHint: 'Alle 9 Felder werden automatisch an dein Raumlicht kalibriert.',
      allCaptured: 'Alle 6 Seiten erfasst und kalibriert! Korrigiere bei Bedarf einzelne Farben.',
      skipToValidation: 'Seiten anpassen',
      watermarkGuide: 'Visuelles Wasserzeichen',
      keepTopColor: 'Obere Nachbarfarbe',
      nextStepHint: 'So drehst du den Würfel',
      calibratedTag: 'Auf deine 6 Zentren kalibriert',
    },
    validation: {
      title: 'Seiten korrigieren & prüfen',
      subtitle: 'Wähle eine Farbe in der Palette und tippe auf ein Feld. Wurde eine Seite verdreht gescannt, drehe sie mit einem Klick um 90°.',
      paletteTitle: 'Korrekturpalette',
      centerHint: 'Die 6 Mittelfelder bestimmen jede Seite.',
      integrityTitle: 'Mathematische Diagnose',
      validCube: 'Würfel mathematisch gültig und lösbar',
      invalidCube: 'Fehler erkannt — genaue Details unten',
      exactErrorsTitle: 'Genaue Fehler zum Beheben',
      rotateHint: 'Tipp: Wenn alle Farben stimmen, wurde eine Seite eventuell um 90° verdreht gescannt.',
      checks: {
        counts: '9 Felder pro Farbe (54 gesamt)',
        centers: '6 eindeutige Mittelfelder',
        corners: 'Ausrichtung & Eindeutigkeit der 8 Ecken',
        edges: 'Ausrichtung & Eindeutigkeit der 12 Kanten',
        parity: 'Globale Parität (Ecken = Kanten)',
      },
      errors: {
        tooMany: 'zu viel',
        tooFew: 'fehlend',
        duplicateCenter: 'Zwei Seiten haben dasselbe Zentrum. Prüfe jedes Mittelfeld.',
        invalidCorner: 'Unmögliche oder doppelte Ecke (rot markiert): prüfe alle 3 angrenzenden Seiten.',
        cornerTwist: 'Eine Ecke ist falsch verdreht (Ecken-Parität ≠ 0 mod 3). Prüfe auf eine gedrehte Seite.',
        invalidEdge: 'Unmögliche oder doppelte Kante (rot markiert): prüfe beide Felder dieser Kante.',
        edgeFlip: 'Eine Kante ist umgedreht (ungerade Kanten-Parität). Prüfe die beiden Kantenfarben.',
        permutationParity: 'Zwei Steine sind vertauscht (Ecken- ≠ Kanten-Parität). Prüfe vertauschte Felder oder Seitendrehung.',
      },
      stateStringLabel: 'Singmaster-Zustand (54 Zeichen)',
      alreadySolved: 'Dieser Würfel ist bereits gelöst!',
    },
    player: {
      dragHint: 'Ziehen zum freien Drehen · Scrollen/Pinch zum Zoomen',
      remainingMoves: 'Verbleibende Züge',
      completed: 'Würfel gelöst!',
      readyToStart: 'Startbereit',
      currentMove: 'Aktueller Zug',
      nextUp: 'Nächster Zug',
      speedLabel: 'Tempo',
      slowHint: 'Langsam',
      fastHint: 'Schnell',
      timelineTitle: 'Zugverlauf',
      emptyTitle: 'Keine aktive Lösung',
      emptyDesc: 'Starte den Demo-Modus oder scanne deinen Würfel für die 3D-Animation.',
      scrambleApplied: 'Mischung',
      views: { iso: 'Isometrisch', front: 'Vorne', back: 'Hinten' },
    },
    android: {
      title: 'Vollständiges Android-Studio-Projekt (Kotlin / Jetpack Compose)',
      subtitle: 'Login-Oberfläche, 5 Sprachen mit Arabisch-RTL, CameraX-Würfel-Wasserzeichen, 6-Zentren-Kalibrierung und OpenGL ES 2.0.',
      filesCount: 'kompilierbare Dateien',
      treeTitle: 'Android-Projektbaum',
    },
  },
};
