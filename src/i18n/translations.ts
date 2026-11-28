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

export function detectSystemLanguage(): Language {
  if (typeof navigator === 'undefined') return 'en';
  const raw = (navigator.languages?.[0] || navigator.language || 'en').toLowerCase();
  const base = raw.split('-')[0] as Language;
  return SUPPORTED_LANGUAGES.some((l) => l.code === base) ? base : 'en';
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
    authCancelled: string;
    authNetworkError: string;
    authSigningIn: string;
    mandatoryGoogleNote: string;
    switchAccount: string;
  };
  onboarding: {
    title: string;
    subtitle: string;
    systemDetected: string;
    continueBtn: string;
  };
  paywall: {
    title: string;
    subtitle: string;
    featureScan: string;
    featureSolver: string;
    featureMultiAngle: string;
    monthlyTitle: string;
    annualTitle: string;
    lifetimeTitle: string;
    trialBadge: string;
    saveBadge: string;
    oneTimeBadge: string;
    perMonth: string;
    perYear: string;
    oneTimePriceNote: string;
    trialPriceDetail: string;
    ctaStartTrial: string;
    ctaLifetime: string;
    restorePurchases: string;
    restoring: string;
    restoreSuccess: string;
    restoreEmpty: string;
    purchaseError: string;
    legalAutoRenew: string;
    privacyPolicy: string;
    termsOfUse: string;
    checkingEntitlement: string;
    activePremium: string;
  };
  settings: {
    title: string;
    accountSection: string;
    subscriptionSection: string;
    subscriptionActive: string;
    subscriptionManage: string;
    preferencesSection: string;
    languageLabel: string;
    themeLabel: string;
    legalSection: string;
    signOutBtn: string;
    deleteAccountBtn: string;
    deleteConfirmTitle: string;
    deleteConfirmBody: string;
    deleteConfirmAction: string;
    cancelBtn: string;
    deletingAccount: string;
    deleteError: string;
    resetOnboardingBtn: string;
    closeBtn: string;
  };
  freemium: {
    goProButton: string;
    proActiveBadge: string;
    freePlanLabel: string;
    proPlanLabel: string;
    sessionUnlockedLabel: string;
    modalTitle: string;
    modalSubtitle: string;
    lockedFeaturePrefix: string;
    benefitNoAds: string;
    benefitSpeed: string;
    benefitPatterns: string;
    benefitThemes: string;
    oneTimeTag: string;
    buyProCta: string;
    buyingCta: string;
    orDivider: string;
    watchRewardedCta: string;
    rewardedDesc: string;
    rewardedActiveToast: string;
    restorePurchases: string;
    restoring: string;
    restoreSuccess: string;
    restoreEmpty: string;
    purchaseSuccess: string;
    purchaseError: string;
    oneTimeLegal: string;
    adBannerLabel: string;
    adBannerCopy: string;
    adBannerRemoveCta: string;
    interstitialTitle: string;
    interstitialSubtitle: string;
    interstitialSkipIn: string;
    interstitialClose: string;
    interstitialCapNote: string;
    rewardedModalTitle: string;
    rewardedModalSubtitle: string;
    rewardedCountdown: string;
    rewardedClaimBtn: string;
    speedProLockedHint: string;
    patternsSectionTitle: string;
    patternsLockedTag: string;
    patternCheckerboard: string;
    patternCubeInCube: string;
    patternSuperflip: string;
    patternCross: string;
    featureUltraSpeed: string;
    featureSpecialPatterns: string;
    featurePremiumThemes: string;
    cubeThemeLabel: string;
    themeClassic: string;
    themeCarbon: string;
    themePastel: string;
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
    methods: {
      singleFace: string;
      threeFaces: string;
      manualColor: string;
      adjustColorsCta: string;
    };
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
    centerAligned: string;
    centerExpected: string;
    turnMotion: {
      start: string;
      turn_left: string;
      return_tilt_down: string;
      flip_up_180: string;
    };
    corner: {
      title: string;
      subtitle: string;
      shotProgress: string;
      shotLabel: string;
      captureShotBtn: string;
      importOneShot: string;
      importFiveShots: string;
      simulateShot: string;
      reconstructCta: string;
      allFiveCaptured: string;
      topRole: string;
      leftRole: string;
      rightRole: string;
      centersMatched: string;
      coverageTitle: string;
      consensusLabel: string;
      motions: {
        start: string;
        turn_left: string;
        flip_up_180: string;
        turn_180: string;
      };
      shotHints: readonly string[];
    };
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
    help: {
      buttonLabel: string;
      modalTitle: string;
      modalSubtitle: string;
      close: string;
      allGoodTitle: string;
      allGoodDesc: string;
      autoRotationTitle: string;
      autoRotationDesc: string;
      swapLrModeNote: string;
      mirrorModeNote: string;
      applyAutoRotation: string;
      singleFixTitle: string;
      singleFixDesc: string;
      applySingleFix: string;
      swapSuggestionsTitle: string;
      swapSuggestionsDesc: string;
      highlightBtn: string;
      applySwapBtn: string;
      sameFaceTag: string;
      rowLabel: string;
      colLabel: string;
      orientationTitle: string;
      orientationDesc: string;
      physicalNote: string;
      guides: {
        color_counts: { title: string; why: string; how: string };
        duplicate_centers: { title: string; why: string; how: string };
        invalid_corner: { title: string; why: string; how: string };
        corner_twist: { title: string; why: string; how: string };
        invalid_edge: { title: string; why: string; how: string };
        edge_flip: { title: string; why: string; how: string };
        permutation_parity: { title: string; why: string; how: string };
      };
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
      authError: 'Connexion impossible pour le moment. Veuillez réessayer.',
      authCancelled: 'Connexion Google annulée.',
      authNetworkError: 'Erreur réseau. Vérifiez votre connexion Internet puis réessayez.',
      authSigningIn: 'Connexion avec Google en cours…',
      mandatoryGoogleNote: 'Un compte Google est requis pour synchroniser vos résolutions et vérifier votre accès Premium.',
      switchAccount: 'Connexion',
    },
    onboarding: {
      title: 'Choisissez votre langue',
      subtitle: 'Nous avons présélectionné la langue détectée sur votre appareil. Vous pourrez la modifier à tout moment dans les paramètres.',
      systemDetected: 'Détectée automatiquement',
      continueBtn: 'Continuer',
    },
    paywall: {
      title: 'Débloquez Cubix Studio Premium',
      subtitle: 'Activez votre essai gratuit de 7 jours ou choisissez l’accès à vie pour scanner et résoudre tous vos cubes en 3D.',
      featureScan: 'Scan intelligent 6×1 et multi-angles 5×3 calibré CIELAB',
      featureSolver: 'Résolution optimale pas à pas en 3D temps réel',
      featureMultiAngle: 'Diagnostic d’erreurs et réparation automatique en 1 clic',
      monthlyTitle: 'Mensuel',
      annualTitle: 'Annuel',
      lifetimeTitle: 'Perpétuel',
      trialBadge: '7 jours gratuits',
      saveBadge: 'Économisez {pct}%',
      oneTimeBadge: 'Paiement unique · Sans renouvellement',
      perMonth: '/ mois',
      perYear: '/ an',
      oneTimePriceNote: 'Accès illimité à vie',
      trialPriceDetail: '7 jours gratuits, puis {price}',
      ctaStartTrial: 'Démarrer l’essai gratuit de 7 jours',
      ctaLifetime: 'Débloquer l’accès perpétuel',
      restorePurchases: 'Restaurer les achats',
      restoring: 'Restauration en cours…',
      restoreSuccess: 'Votre accès Premium a bien été restauré.',
      restoreEmpty: 'Aucun abonnement ou achat perpétuel actif trouvé sur ce compte.',
      purchaseError: 'L’achat n’a pas pu être finalisé. Vérifiez votre connexion et réessayez.',
      legalAutoRenew: 'Après l’essai gratuit de 7 jours, l’abonnement est automatiquement renouvelé au tarif affiché sauf annulation au moins 24 h avant la fin de la période en cours dans les paramètres Google Play.',
      privacyPolicy: 'Politique de confidentialité',
      termsOfUse: 'Conditions d’utilisation',
      checkingEntitlement: 'Vérification de votre accès Premium…',
      activePremium: 'Accès Premium actif',
    },
    settings: {
      title: 'Paramètres',
      accountSection: 'Compte Google',
      subscriptionSection: 'Abonnement & Accès',
      subscriptionActive: 'Premium actif',
      subscriptionManage: 'Voir les offres / Restaurer',
      preferencesSection: 'Préférences',
      languageLabel: 'Langue de l’interface',
      themeLabel: 'Thème d’affichage',
      legalSection: 'Mentions légales',
      signOutBtn: 'Se déconnecter',
      deleteAccountBtn: 'Supprimer mon compte',
      deleteConfirmTitle: 'Supprimer définitivement le compte ?',
      deleteConfirmBody: 'Cette action est irréversible. Votre profil et votre historique de résolutions seront définitivement supprimés de nos serveurs (conformité Google Play). Vos abonnements actifs doivent être annulés depuis Google Play.',
      deleteConfirmAction: 'Supprimer définitivement',
      cancelBtn: 'Annuler',
      deletingAccount: 'Suppression du compte…',
      deleteError: 'Impossible de supprimer le compte. Reconnectez-vous puis réessayez.',
      resetOnboardingBtn: 'Revoir l’écran de langue',
      closeBtn: 'Fermer',
    },
    freemium: {
      goProButton: 'Passer Pro',
      proActiveBadge: 'Pro',
      freePlanLabel: 'Version gratuite (avec publicités)',
      proPlanLabel: 'Version Pro perpétuelle activée',
      sessionUnlockedLabel: 'Débloqué pour cette session',
      modalTitle: 'Passez à Cubix Pro',
      modalSubtitle: 'Un seul paiement définitif pour supprimer définitivement les publicités et débloquer tous les outils avancés.',
      lockedFeaturePrefix: 'Fonctionnalité Pro',
      benefitNoAds: 'Zéro publicité (aucune bannière, aucun interstitiel, zéro requête pub)',
      benefitSpeed: 'Vitesse d’animation ultra-rapide jusqu’à 3.0× dans le lecteur 3D',
      benefitPatterns: 'Motifs spéciaux 3D : Damier, Cube dans un Cube, Superflip et Croix',
      benefitThemes: 'Thèmes visuels avancés et mises à jour perpétuelles incluses',
      oneTimeTag: 'Achat unique à vie · Sans abonnement',
      buyProCta: 'Débloquer Pro à vie ({price})',
      buyingCta: 'Activation en cours…',
      orDivider: 'ou',
      watchRewardedCta: 'Regarder une vidéo (1 session offerte)',
      rewardedDesc: 'Débloquez temporairement la vitesse 3.0× et les motifs spéciaux pour cette session.',
      rewardedActiveToast: 'Avantages Pro débloqués pour cette session !',
      restorePurchases: 'Restaurer les achats',
      restoring: 'Vérification Google Play…',
      restoreSuccess: 'Votre achat Pro perpétuel a été restauré.',
      restoreEmpty: 'Aucun achat pro_version_lifetime trouvé sur cet appareil.',
      purchaseSuccess: 'Version Pro activée ! Toutes les publicités sont désactivées.',
      purchaseError: 'Achat impossible pour le moment. Veuillez réessayer.',
      oneTimeLegal: 'Paiement unique non renouvelable géré par Google Play (pro_version_lifetime). Synchronisé automatiquement sur vos appareils Android.',
      adBannerLabel: 'Annonce',
      adBannerCopy: 'Bannière adaptative AdMob — masquée automatiquement en Version Pro',
      adBannerRemoveCta: 'Retirer',
      interstitialTitle: 'Pause sponsorisée',
      interstitialSubtitle: 'Affichée uniquement après une résolution complète (max. 1 toutes les 3 résolutions ou 3 minutes).',
      interstitialSkipIn: 'Fermer dans {sec}s',
      interstitialClose: 'Continuer',
      interstitialCapNote: 'Jamais affichée pendant le scan caméra',
      rewardedModalTitle: 'Vidéo récompensée AdMob',
      rewardedModalSubtitle: 'Regardez cette courte annonce jusqu’à la fin pour débloquer la vitesse 3.0× et les motifs spéciaux pour cette session.',
      rewardedCountdown: 'Récompense dans {sec}s…',
      rewardedClaimBtn: 'Activer mes avantages (1 session)',
      speedProLockedHint: 'Vitesse > 1.5× réservée Pro (ou vidéo récompensée)',
      patternsSectionTitle: 'Motifs spéciaux 3D',
      patternsLockedTag: 'Pro · 1 vidéo',
      patternCheckerboard: 'Damier',
      patternCubeInCube: 'Cube dans Cube',
      patternSuperflip: 'Superflip',
      patternCross: 'Croix 6 faces',
      featureUltraSpeed: 'Vitesse ultra-rapide (3.0×)',
      featureSpecialPatterns: 'Motifs spéciaux 3D',
      featurePremiumThemes: 'Thèmes avancés',
      cubeThemeLabel: 'Style visuel',
      themeClassic: 'Classique',
      themeCarbon: 'Carbone (Pro)',
      themePastel: 'Pastel (Pro)',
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
      methods: {
        singleFace: 'Photo par face (6×1)',
        threeFaces: 'Photo 3 faces (5×3)',
        manualColor: 'Ajuster par couleur',
        adjustColorsCta: 'Ajuster par couleur & valider',
      },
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
      nextStepHint: 'Direction à suivre',
      calibratedTag: 'Calibré sur vos 6 centres',
      centerAligned: 'Centre aligné',
      centerExpected: 'Centre attendu',
      turnMotion: {
        start: 'Départ · Face devant vous',
        turn_left: '← Pivotez 90° à GAUCHE',
        return_tilt_down: '← Retour Vert puis ↓ Inclinez vers vous',
        flip_up_180: '↑ Basculez de 180° vers le HAUT',
      },
      corner: {
        title: 'Capture 3D — 5 photos de 3 faces',
        subtitle: 'Prenez 5 photos en montrant 3 faces à la fois dans le cube en filigrane. L’orientation est verrouillée automatiquement et chaque face est vérifiée 2 à 3 fois avant la reconstruction finale.',
        shotProgress: 'Photos prises (3 faces / photo)',
        shotLabel: 'Photo',
        captureShotBtn: 'Capturer ces 3 faces',
        importOneShot: 'Importer cette photo',
        importFiveShots: 'Importer 5 photos',
        simulateShot: 'Simuler cette prise',
        reconstructCta: 'Reconstruire & vérifier le cube',
        allFiveCaptured: 'Les 5 photos (15 lectures de faces) sont prêtes — cube reconstruit avec vérification croisée !',
        topRole: 'Haut',
        leftRole: 'Gauche',
        rightRole: 'Droite',
        centersMatched: '3 centres alignés',
        coverageTitle: 'Couverture multi-vues des 6 faces',
        consensusLabel: 'Accord multi-vues',
        motions: {
          start: 'Départ · Coin Blanc-Vert-Rouge',
          turn_left: '← Tournez 90° à GAUCHE (Blanc en haut)',
          flip_up_180: '↑ Retournez le cube (Jaune en haut)',
          turn_180: '↻ Tournez 180° (Jaune en haut)',
        },
        shotHints: [
          'Tenez le cube avec le Blanc en haut, le Vert en bas-gauche et le Rouge en bas-droite.',
          'Gardez le Blanc en haut et tournez le cube de 90° vers la gauche (Rouge à gauche, Bleu à droite).',
          'Gardez le Blanc en haut et tournez encore de 90° vers la gauche (Bleu à gauche, Orange à droite).',
          'Retournez le cube pour placer le Jaune en haut, avec le Vert en bas-gauche et l’Orange en bas-droite.',
          'Gardez le Jaune en haut et tournez de 180° pour montrer Bleu en bas-gauche et Rouge en bas-droite.',
        ],
      },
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
      help: {
        buttonLabel: 'Aide : Comment corriger ?',
        modalTitle: 'Diagnostic & Guide de correction',
        modalSubtitle: 'Voici exactement pourquoi le cube est refusé et comment le corriger étape par étape.',
        close: 'Fermer',
        allGoodTitle: 'Aucune erreur détectée',
        allGoodDesc: 'Votre cube est mathématiquement valide et prêt à être résolu en 3D.',
        autoRotationTitle: 'Correction d’orientation trouvée automatiquement !',
        autoRotationDesc: 'Vos 54 couleurs sont justes, mais une ou plusieurs faces ont simplement été scannées tournées.',
        swapLrModeNote: 'Direction inversée détectée : les faces Gauche et Droite ont été scannées dans le sens opposé.',
        mirrorModeNote: 'Effet miroir caméra détecté : les 6 faces ont été inversées horizontalement.',
        applyAutoRotation: 'Corriger l’orientation automatiquement',
        singleFixTitle: '1 seule case erronée identifiée !',
        singleFixDesc: 'Changer cette unique case rend immédiatement le cube valide et prêt à résoudre :',
        applySingleFix: 'Corriger en 1 clic',
        swapSuggestionsTitle: 'Paires de cases à vérifier en priorité sur votre cube',
        swapSuggestionsDesc: 'Toutes vos couleurs sont en 9/9. Vérifiez ces paires exactes sur votre vrai cube — l’une d’elles suffit à rendre le cube valide :',
        highlightBtn: 'Localiser',
        applySwapBtn: 'Échanger',
        sameFaceTag: 'Même face',
        rowLabel: 'L',
        colLabel: 'C',
        orientationTitle: 'Rappel d’orientation des 6 faces',
        orientationDesc: 'Pour que le patron 2D corresponde à la réalité : faces Verte, Rouge, Bleue et Orange ont le Blanc en haut ; la face Blanche a le Bleu en haut ; la face Jaune a le Vert en haut.',
        physicalNote: 'Remarque importante : si votre vrai Rubik’s Cube s’est déjà démonté ou qu’un coin a été tourné à la main, il est mathématiquement impossible à résoudre sans replacer physiquement la pièce.',
        guides: {
          color_counts: {
            title: 'Nombre de couleurs déséquilibré (pas 9 par couleur)',
            why: 'La caméra a probablement confondu deux couleurs proches sous l’éclairage (souvent Rouge ↔ Orange ou Blanc ↔ Jaune).',
            how: 'Sélectionnez dans la palette la couleur manquante (-1) puis touchez sur le patron la case mal détectée parmi les couleurs en trop (+1).',
          },
          duplicate_centers: {
            title: 'Deux faces ont la même couleur au centre',
            why: 'Chaque centre d’un Rubik’s Cube est fixe et unique (1 Blanc, 1 Rouge, 1 Vert, 1 Jaune, 1 Orange, 1 Bleu).',
            how: 'Corrigez les cases centrales entourées en rouge pour que les 6 centres soient tous différents.',
          },
          invalid_corner: {
            title: 'Coin impossible ou présent deux fois',
            why: 'Un coin réunit 3 couleurs qui ne peuvent pas coexister (ex. Blanc+Jaune) ou deux coins identiques apparaissent. C’est souvent dû à une face scannée tournée de 90°.',
            how: 'Regardez les cases entourées en rouge : vérifiez ces 3 stickers sur votre vrai cube ou essayez le bouton 90° sur la face concernée.',
          },
          corner_twist: {
            title: 'Un coin est pivoté sur lui-même',
            why: 'Toutes les pièces existent, mais l’orientation globale des 8 coins est impossible. Cela vient soit d’une face tournée, soit de 2 couleurs inversées sur un coin, soit d’un coin physiquement tordu à la main.',
            how: 'Vérifiez chaque coin sur votre vrai cube (en particulier ceux avec Blanc/Jaune) ou utilisez les suggestions ci-dessus.',
          },
          invalid_edge: {
            title: 'Arête impossible ou présente deux fois',
            why: 'Une arête (case milieu d’un bord) a deux couleurs opposées (ex. Vert+Bleu) ou existe en double.',
            how: 'Inspectez les cases entourées en rouge sur votre vrai cube et corrigez la mauvaise couleur.',
          },
          edge_flip: {
            title: 'Une arête est retournée (parité impaire)',
            why: 'Deux stickers d’une arête ont été lus à l’envers (ou une arête a été remontée à l’envers sur le vrai cube).',
            how: 'Vérifiez les 12 arêtes (milieux des bords) contre votre cube réel, surtout les paires Rouge/Orange et Blanc/Jaune.',
          },
          permutation_parity: {
            title: '2 pièces semblent échangées (parité globale)',
            why: 'Vos 9 cases par couleur, vos 8 coins et vos 12 arêtes sont tous bons, mais mathématiquement deux pièces sont permutées. Cela arrive quand 2 cases ont été échangées lors de la correction ou si une face a été mal orientée.',
            how: 'Comparez les paires suggérées ci-dessus directement avec votre cube physique (Ligne/Colonne indiquées), vérifiez que la face Blanche a bien le Bleu en haut et la face Jaune le Vert en haut.',
          },
        },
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
      authError: 'Unable to sign in right now. Please try again.',
      authCancelled: 'Google sign-in was cancelled.',
      authNetworkError: 'Network error. Please check your internet connection and try again.',
      authSigningIn: 'Signing in with Google…',
      mandatoryGoogleNote: 'A Google account is required to sync your solves and verify your Premium access.',
      switchAccount: 'Sign In',
    },
    onboarding: {
      title: 'Choose your language',
      subtitle: 'We pre-selected your device language if supported (otherwise English). You can change it anytime in Settings.',
      systemDetected: 'Detected automatically',
      continueBtn: 'Continue',
    },
    paywall: {
      title: 'Unlock Cubix Studio Premium',
      subtitle: 'Start your 7-day free trial or choose lifetime access to scan and solve any 3×3 cube in real-time 3D.',
      featureScan: 'CIELAB calibrated 6×1 single-face & 5×3 multi-angle scanner',
      featureSolver: 'Optimal Kociemba step-by-step interactive 3D solver',
      featureMultiAngle: 'Smart error diagnostics & 1-tap automatic cube repair',
      monthlyTitle: 'Monthly',
      annualTitle: 'Annual',
      lifetimeTitle: 'Lifetime',
      trialBadge: '7-day free trial',
      saveBadge: 'Save {pct}%',
      oneTimeBadge: 'One-time payment · No renewal',
      perMonth: '/ month',
      perYear: '/ year',
      oneTimePriceNote: 'Unlimited lifetime access',
      trialPriceDetail: '7 days free, then {price}',
      ctaStartTrial: 'Start 7-day free trial',
      ctaLifetime: 'Unlock Lifetime Access',
      restorePurchases: 'Restore Purchases',
      restoring: 'Restoring purchases…',
      restoreSuccess: 'Your Premium access has been restored.',
      restoreEmpty: 'No active subscription or lifetime purchase was found on this account.',
      purchaseError: 'Purchase could not be completed. Please check your connection and try again.',
      legalAutoRenew: 'After the 7-day free trial, your subscription automatically renews at the displayed store price unless canceled at least 24 hours before the end of the current period in Google Play settings.',
      privacyPolicy: 'Privacy Policy',
      termsOfUse: 'Terms of Use',
      checkingEntitlement: 'Checking your Premium entitlement…',
      activePremium: 'Premium active',
    },
    settings: {
      title: 'Settings',
      accountSection: 'Google Account',
      subscriptionSection: 'Subscription & Access',
      subscriptionActive: 'Premium active',
      subscriptionManage: 'View plans / Restore',
      preferencesSection: 'Preferences',
      languageLabel: 'Interface language',
      themeLabel: 'Display theme',
      legalSection: 'Legal',
      signOutBtn: 'Sign Out',
      deleteAccountBtn: 'Delete Account',
      deleteConfirmTitle: 'Permanently delete your account?',
      deleteConfirmBody: 'This action cannot be undone. Your profile and saved solve history will be permanently removed from our servers (Google Play compliance). Active subscriptions must be canceled in Google Play.',
      deleteConfirmAction: 'Delete permanently',
      cancelBtn: 'Cancel',
      deletingAccount: 'Deleting account…',
      deleteError: 'Could not delete your account. Please sign in again and retry.',
      resetOnboardingBtn: 'Show language welcome again',
      closeBtn: 'Close',
    },
    freemium: {
      goProButton: 'Go Pro',
      proActiveBadge: 'Pro',
      freePlanLabel: 'Free version (ad-supported)',
      proPlanLabel: 'Lifetime Pro unlocked',
      sessionUnlockedLabel: 'Unlocked for this session',
      modalTitle: 'Upgrade to Cubix Pro',
      modalSubtitle: 'One single lifetime purchase to remove all ads permanently and unlock every advanced 3D solver feature.',
      lockedFeaturePrefix: 'Pro Feature',
      benefitNoAds: 'Zero ads forever (no banners, no interstitials, zero ad requests)',
      benefitSpeed: 'Ultra-fast 3D animation speed up to 3.0× in the solver player',
      benefitPatterns: 'Special 3D Cube Patterns: Checkerboard, Cube-in-Cube, Superflip & Cross',
      benefitThemes: 'Premium visual themes and all future updates included',
      oneTimeTag: 'One-time lifetime purchase · No subscription',
      buyProCta: 'Unlock Pro Lifetime ({price})',
      buyingCta: 'Processing purchase…',
      orDivider: 'or',
      watchRewardedCta: 'Watch a short video (unlock 1 session)',
      rewardedDesc: 'Temporarily unlock 3.0× speed and special patterns for this session.',
      rewardedActiveToast: 'Pro perks unlocked for this session!',
      restorePurchases: 'Restore Purchases',
      restoring: 'Checking Google Play…',
      restoreSuccess: 'Your Lifetime Pro purchase has been restored.',
      restoreEmpty: 'No pro_version_lifetime purchase found on this device.',
      purchaseSuccess: 'Cubix Pro unlocked! All ads have been permanently disabled.',
      purchaseError: 'Purchase could not be completed. Please try again.',
      oneTimeLegal: 'One-time non-consumable purchase via Google Play (pro_version_lifetime). Automatically synced across your Android devices.',
      adBannerLabel: 'Ad',
      adBannerCopy: 'AdMob Adaptive Banner — automatically removed in Pro version',
      adBannerRemoveCta: 'Remove',
      interstitialTitle: 'Sponsored Break',
      interstitialSubtitle: 'Shown strictly after completing a full solve (capped at 1 per 3 solves or 3 minutes).',
      interstitialSkipIn: 'Close in {sec}s',
      interstitialClose: 'Continue',
      interstitialCapNote: 'Never shown during camera scanning',
      rewardedModalTitle: 'AdMob Rewarded Video',
      rewardedModalSubtitle: 'Watch this short sponsored video to unlock 3.0× speed and special cube patterns for this session.',
      rewardedCountdown: 'Reward ready in {sec}s…',
      rewardedClaimBtn: 'Claim 1-Session Pro Unlock',
      speedProLockedHint: 'Speed > 1.5× requires Pro (or Rewarded video)',
      patternsSectionTitle: 'Special 3D Patterns',
      patternsLockedTag: 'Pro · 1 video',
      patternCheckerboard: 'Checkerboard',
      patternCubeInCube: 'Cube in Cube',
      patternSuperflip: 'Superflip',
      patternCross: '6-Face Cross',
      featureUltraSpeed: 'Ultra-Fast Speed (3.0×)',
      featureSpecialPatterns: 'Special 3D Patterns',
      featurePremiumThemes: 'Premium Themes',
      cubeThemeLabel: 'Visual Style',
      themeClassic: 'Classic',
      themeCarbon: 'Carbon (Pro)',
      themePastel: 'Pastel (Pro)',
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
      methods: {
        singleFace: '1 Face / Photo (6)',
        threeFaces: '3 Faces / Photo (5)',
        manualColor: 'Adjust by Color',
        adjustColorsCta: 'Adjust by color & validate',
      },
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
      nextStepHint: 'Direction to turn',
      calibratedTag: 'Calibrated to your 6 centers',
      centerAligned: 'Center aligned',
      centerExpected: 'Expected center',
      turnMotion: {
        start: 'Start · Face toward camera',
        turn_left: '← Turn cube 90° LEFT',
        return_tilt_down: '← Back to Green, then ↓ Tilt toward you',
        flip_up_180: '↑ Flip cube 180° UPWARD',
      },
      corner: {
        title: '3D Corner Scan — 5 Photos × 3 Faces',
        subtitle: 'Take 5 corner photos showing 3 faces at once inside the isometric wireframe. Orientation locks automatically and every face is cross-checked 2–3× to reconstruct the cube.',
        shotProgress: 'Photos captured (3 faces / shot)',
        shotLabel: 'Shot',
        captureShotBtn: 'Capture 3 Faces',
        importOneShot: 'Import This Photo',
        importFiveShots: 'Import 5 Photos',
        simulateShot: 'Simulate Shot',
        reconstructCta: 'Reconstruct & Verify Cube',
        allFiveCaptured: 'All 5 photos (15 face views) captured — cube reconstructed with multi-view consensus!',
        topRole: 'Top',
        leftRole: 'Left',
        rightRole: 'Right',
        centersMatched: 'All 3 centers aligned',
        coverageTitle: '6-Face Multi-View Coverage',
        consensusLabel: 'Multi-view agreement',
        motions: {
          start: 'Start · White-Green-Red corner',
          turn_left: '← Turn 90° LEFT (keep White on top)',
          flip_up_180: '↑ Flip upside down (Yellow on top)',
          turn_180: '↻ Turn 180° (keep Yellow on top)',
        },
        shotHints: [
          'Hold White on top, Green bottom-left, and Red bottom-right inside the 3-face wireframe.',
          'Keep White on top and turn 90° left (Red bottom-left, Blue bottom-right).',
          'Keep White on top and turn 90° left again (Blue bottom-left, Orange bottom-right).',
          'Flip the cube upside down so Yellow is on top, Green bottom-left, and Orange bottom-right.',
          'Keep Yellow on top and turn 180° to show Blue bottom-left and Red bottom-right.',
        ],
      },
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
      help: {
        buttonLabel: 'Help: How to Fix?',
        modalTitle: 'Diagnostics & Repair Assistant',
        modalSubtitle: 'Understand exactly why the cube was rejected and how to fix it step by step.',
        close: 'Close',
        allGoodTitle: 'No errors detected',
        allGoodDesc: 'Your cube is mathematically valid and ready to solve in 3D.',
        autoRotationTitle: 'Automatic face orientation fix found!',
        autoRotationDesc: 'All 54 colors are accurate, but one or more faces were scanned rotated 90°/180°.',
        swapLrModeNote: 'Opposite turn direction detected: Left and Right faces were scanned reversed.',
        mirrorModeNote: 'Camera horizontal mirror detected across the 6 faces.',
        applyAutoRotation: 'Fix Orientation Automatically',
        singleFixTitle: 'Exact 1-sticker fix found!',
        singleFixDesc: 'Updating this single sticker makes the entire cube valid and ready to solve:',
        applySingleFix: 'Fix in 1 tap',
        swapSuggestionsTitle: 'Most likely sticker pairs to check on your real cube',
        swapSuggestionsDesc: 'All colors are 9/9. Inspect these exact pairs on your physical cube — fixing one resolves the error:',
        highlightBtn: 'Locate',
        applySwapBtn: 'Swap',
        sameFaceTag: 'Same face',
        rowLabel: 'R',
        colLabel: 'C',
        orientationTitle: '6-Face Orientation Reference',
        orientationDesc: 'Green, Red, Blue & Orange faces must have White at the top; White face has Blue at top; Yellow face has Green at top.',
        physicalNote: 'Note: if your physical Rubik’s Cube was ever popped and reassembled with a twisted corner or swapped edge, it cannot be solved without physically fixing that piece.',
        guides: {
          color_counts: {
            title: 'Color count mismatch (not 9 per color)',
            why: 'Ambient light caused two similar colors (often Red ↔ Orange or White ↔ Yellow) to be confused.',
            how: 'Pick the missing color (-1) in the palette, then tap the misread sticker among the surplus color (+1).',
          },
          duplicate_centers: {
            title: 'Duplicate center color',
            why: 'The 6 center stickers on a 3×3 cube are fixed and must all be different colors.',
            how: 'Fix the red-outlined center stickers so all 6 centers are unique.',
          },
          invalid_corner: {
            title: 'Impossible or duplicate corner',
            why: 'A corner has opposite colors (like White+Yellow) or appears twice — often caused by a face scanned rotated 90°.',
            how: 'Check the red-highlighted stickers against your real cube, or tap the 90° rotate button on that face.',
          },
          corner_twist: {
            title: 'Twisted corner parity error',
            why: 'All 8 corners exist, but their twist sum is invalid (either a misread sticker, rotated face, or physically twisted corner).',
            how: 'Check corners on your real cube (especially White/Yellow corners) or review the top swap candidates above.',
          },
          invalid_edge: {
            title: 'Impossible or duplicate edge',
            why: 'An edge piece combines opposite colors or appears twice.',
            how: 'Compare the red-outlined edge stickers with your real cube and recolor the wrong sticker.',
          },
          edge_flip: {
            title: 'Flipped edge parity error',
            why: 'An edge has its two colors reversed (or was physically flipped during reassembly).',
            how: 'Verify all 12 middle-edge stickers against your real cube, especially Red/Orange and White/Yellow pairs.',
          },
          permutation_parity: {
            title: 'Two pieces appear swapped (global parity)',
            why: 'All 9/9 color counts, 8 corners, and 12 edges look valid, but mathematically two pieces are swapped. This happens if two stickers were swapped during editing or a face orientation is off.',
            how: 'Compare the exact suggested pairs above (Row/Col shown) with your real cube, and verify White has Blue on top and Yellow has Green on top.',
          },
        },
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
      authError: 'تعذّر تسجيل الدخول حالياً. يرجى المحاولة لاحقاً.',
      authCancelled: 'تم إلغاء تسجيل الدخول بحساب Google.',
      authNetworkError: 'خطأ في الشبكة. تحقق من اتصالك بالإنترنت وحاول مجدداً.',
      authSigningIn: 'جارٍ تسجيل الدخول عبر Google…',
      mandatoryGoogleNote: 'مطلوب حساب Google لمزامنة حلولك والتحقق من اشتراك Premium.',
      switchAccount: 'تسجيل الدخول',
    },
    onboarding: {
      title: 'اختر لغتك المفضلة',
      subtitle: 'تم تحديد لغة جهازك تلقائياً إذا كانت مدعومة، ويمكنك تغييرها في أي وقت من الإعدادات.',
      systemDetected: 'مكتشفة تلقائياً',
      continueBtn: 'متابعة',
    },
    paywall: {
      title: 'افتح Cubix Studio Premium',
      subtitle: 'ابدأ تجربتك المجانية لمدة 7 أيام أو اختر الوصول الدائم لمسح وحل مكعبك ثلاثي الأبعاد.',
      featureScan: 'مسح ذكي 6×1 وثلاثي الأوجه 5×3 بمعايرة CIELAB',
      featureSolver: 'حل مثالي خطوة بخطوة مع تحريك ثلاثي الأبعاد فوري',
      featureMultiAngle: 'تشخيص دقيق للأخطاء وإصلاح تلقائي بلمسة واحدة',
      monthlyTitle: 'شهري',
      annualTitle: 'سنوي',
      lifetimeTitle: 'دائم مدى الحياة',
      trialBadge: '7 أيام مجاناً',
      saveBadge: 'وفّر {pct}%',
      oneTimeBadge: 'دفعة واحدة · بدون تجديد',
      perMonth: '/ شهرياً',
      perYear: '/ سنوياً',
      oneTimePriceNote: 'وصول غير محدود مدى الحياة',
      trialPriceDetail: '7 أيام مجاناً، ثم {price}',
      ctaStartTrial: 'ابدأ التجربة المجانية لمدة 7 أيام',
      ctaLifetime: 'فتح الوصول الدائم',
      restorePurchases: 'استعادة المشتريات',
      restoring: 'جارٍ استعادة المشتريات…',
      restoreSuccess: 'تمت استعادة اشتراك Premium بنجاح.',
      restoreEmpty: 'لم يتم العثور على اشتراك أو شراء نشط لهذا الحساب.',
      purchaseError: 'تعذّر إتمام الشراء. تحقق من الاتصال وحاول مجدداً.',
      legalAutoRenew: 'بعد التجربة المجانية لمدة 7 أيام، يتجدد الاشتراك تلقائياً بالسعر المعروض ما لم يتم إلغاؤه قبل 24 ساعة على الأقل من نهاية الفترة الحالية عبر إعدادات Google Play.',
      privacyPolicy: 'سياسة الخصوصية',
      termsOfUse: 'شروط الاستخدام',
      checkingEntitlement: 'جارٍ التحقق من صلاحية Premium…',
      activePremium: 'اشتراك Premium نشط',
    },
    settings: {
      title: 'الإعدادات',
      accountSection: 'حساب Google',
      subscriptionSection: 'الاشتراك والوصول',
      subscriptionActive: 'Premium نشط',
      subscriptionManage: 'عرض الخطط / استعادة',
      preferencesSection: 'التفضيلات',
      languageLabel: 'لغة الواجهة',
      themeLabel: 'مظهر العرض',
      legalSection: 'الشؤون القانونية',
      signOutBtn: 'تسجيل الخروج',
      deleteAccountBtn: 'حذف حسابي',
      deleteConfirmTitle: 'حذف الحساب نهائياً؟',
      deleteConfirmBody: 'هذا الإجراء لا يمكن التراجع عنه. سيتم حذف ملفك الشخصي وسجل الحلول نهائياً من خوادمنا (وفق متطلبات Google Play). يجب إلغاء الاشتراكات النشطة من متجر Google Play.',
      deleteConfirmAction: 'حذف نهائياً',
      cancelBtn: 'إلغاء',
      deletingAccount: 'جارٍ حذف الحساب…',
      deleteError: 'تعذّر حذف الحساب. يرجى إعادة تسجيل الدخول والمحاولة مجدداً.',
      resetOnboardingBtn: 'إعادة عرض شاشة اللغة',
      closeBtn: 'إغلاق',
    },
    freemium: {
      goProButton: 'الترقية إلى Pro',
      proActiveBadge: 'Pro',
      freePlanLabel: 'النسخة المجانية (مدعومة بالإعلانات)',
      proPlanLabel: 'نسخة Pro الدائمة مفعّلة',
      sessionUnlockedLabel: 'مفتوح لهذه الجلسة',
      modalTitle: 'ترقية إلى Cubix Pro',
      modalSubtitle: 'دفعة واحدة مدى الحياة لإزالة جميع الإعلانات نهائياً وفتح جميع المزايا المتقدمة.',
      lockedFeaturePrefix: 'ميزة Pro',
      benefitNoAds: 'بدون إعلانات نهائياً (لا بانر، لا إعلانات بينية، بدون أي طلب إعلاني)',
      benefitSpeed: 'سرعة تحريك ثلاثي الأبعاد فائقة تصل إلى 3.0×',
      benefitPatterns: 'أنماط مكعب 3D خاصة: رقعة الشطرنج، مكعب داخل مكعب، سوبرفليب وصليب',
      benefitThemes: 'سمات بصرية متميزة وتحديثات دائمة مشمولة',
      oneTimeTag: 'شراء لمرة واحدة مدى الحياة · بدون اشتراك',
      buyProCta: 'فتح Pro مدى الحياة ({price})',
      buyingCta: 'جارٍ التفعيل…',
      orDivider: 'أو',
      watchRewardedCta: 'شاهد فيديو قصير (فتح لجلسة واحدة)',
      rewardedDesc: 'افتح مؤقتاً سرعة 3.0× والأنماط الخاصة لهذه الجلسة.',
      rewardedActiveToast: 'تم فتح مزايا Pro لهذه الجلسة!',
      restorePurchases: 'استعادة المشتريات',
      restoring: 'جارٍ التحقق من Google Play…',
      restoreSuccess: 'تمت استعادة نسخة Pro الدائمة بنجاح.',
      restoreEmpty: 'لم يتم العثور على شراء pro_version_lifetime على هذا الجهاز.',
      purchaseSuccess: 'تم تفعيل Cubix Pro! تم إيقاف جميع الإعلانات نهائياً.',
      purchaseError: 'تعذّر إتمام الشراء حالياً. يرجى المحاولة مجدداً.',
      oneTimeLegal: 'شراء لمرة واحدة غير متجدد عبر Google Play (pro_version_lifetime). تتم مزامنته تلقائياً عند إعادة التثبيت.',
      adBannerLabel: 'إعلان',
      adBannerCopy: 'بانر AdMob تكيّفي — يُزال تلقائياً في نسخة Pro',
      adBannerRemoveCta: 'إزالة',
      interstitialTitle: 'فاصل إعلاني',
      interstitialSubtitle: 'يظهر فقط بعد إتمام حل كامل (بحد أقصى إعلان واحد كل 3 حلول أو كل 3 دقائق).',
      interstitialSkipIn: 'الإغلاق خلال {sec}ث',
      interstitialClose: 'متابعة',
      interstitialCapNote: 'لا يظهر أبداً أثناء المسح بالكاميرا',
      rewardedModalTitle: 'فيديو مكافأة AdMob',
      rewardedModalSubtitle: 'شاهد هذا الفيديو القصير بالكامل لفتح سرعة 3.0× والأنماط الخاصة لهذه الجلسة.',
      rewardedCountdown: 'المكافأة خلال {sec}ث…',
      rewardedClaimBtn: 'تفعيل مزايا الجلسة',
      speedProLockedHint: 'السرعة > 1.5× مخصصة لـ Pro (أو فيديو مكافأة)',
      patternsSectionTitle: 'أنماط 3D خاصة',
      patternsLockedTag: 'Pro · فيديو',
      patternCheckerboard: 'رقعة الشطرنج',
      patternCubeInCube: 'مكعب داخل مكعب',
      patternSuperflip: 'سوبرفليب',
      patternCross: 'صليب الأوجه',
      featureUltraSpeed: 'السرعة الفائقة (3.0×)',
      featureSpecialPatterns: 'الأنماط الخاصة 3D',
      featurePremiumThemes: 'السمات المتقدمة',
      cubeThemeLabel: 'النمط البصري',
      themeClassic: 'كلاسيكي',
      themeCarbon: 'كربوني (Pro)',
      themePastel: 'باستيل (Pro)',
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
      methods: {
        singleFace: 'صورة لكل وجه (6)',
        threeFaces: 'صورة لـ 3 أوجه (5)',
        manualColor: 'تعديل بالألوان',
        adjustColorsCta: 'التعديل بالألوان والتحقق',
      },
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
      nextStepHint: 'اتجاه التدوير',
      calibratedTag: 'معاير على مراكز مكعبك الستة',
      centerAligned: 'المركز مطابق',
      centerExpected: 'المركز المطلوب',
      turnMotion: {
        start: 'البداية · الوجه أمام الكاميرا',
        turn_left: '← أدر المكعب 90° نحو اليسار',
        return_tilt_down: '← عُد للأخضر ثم ↓ أمِل الأعلى نحوك',
        flip_up_180: '↑ اقلب المكعب 180° للأعلى',
      },
      corner: {
        title: 'مسح ثلاثي الأبعاد — 5 صور × 3 أوجه',
        subtitle: 'التقط 5 صور تُظهر 3 أوجه في كل لقطة داخل الهيكل ثلاثي الأبعاد. يتم قفل الاتجاه تلقائياً والتحقق من كل وجه 2 إلى 3 مرات لإعادة بناء المكعب بدقة.',
        shotProgress: 'صور ملتقطة (3 أوجه / صورة)',
        shotLabel: 'صورة',
        captureShotBtn: 'التقاط الأوجه الـ 3',
        importOneShot: 'استيراد هذه الصورة',
        importFiveShots: 'استيراد 5 صور',
        simulateShot: 'محاكاة اللقطة',
        reconstructCta: 'إعادة بناء والتحقق من المكعب',
        allFiveCaptured: 'اكتملت الصور الـ 5 (15 قراءة للأوجه) — تم إعادة بناء المكعب بدقة متعددة الزوايا!',
        topRole: 'أعلى',
        leftRole: 'يسار',
        rightRole: 'يمين',
        centersMatched: 'المراكز الـ 3 متطابقة',
        coverageTitle: 'تغطية الأوجه الستة متعددة الزوايا',
        consensusLabel: 'توافق القراءات',
        motions: {
          start: 'البداية · زاوية أبيض-أخضر-أحمر',
          turn_left: '← أدِر 90° لليسار (الأبيض بالأعلى)',
          flip_up_180: '↑ اقلب المكعب (الأصفر بالأعلى)',
          turn_180: '↻ أدِر 180° (الأصفر بالأعلى)',
        },
        shotHints: [
          'أمسك المكعب بالأبيض في الأعلى، والأخضر أسفل اليسار، والأحمر أسفل اليمين.',
          'أبقِ الأبيض في الأعلى وأدر المكعب 90° لليسار (أحمر يساراً، أزرق يميناً).',
          'أبقِ الأبيض في الأعلى وأدر 90° لليسار مجدداً (أزرق يساراً، برتقالي يميناً).',
          'اقلب المكعب ليصبح الأصفر بالأعلى، والأخضر أسفل اليسار، والبرتقالي أسفل اليمين.',
          'أبقِ الأصفر بالأعلى وأدر 180° لإظهار الأزرق أسفل اليسار والأحمر أسفل اليمين.',
        ],
      },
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
      help: {
        buttonLabel: 'مساعدة: كيف أصحح الخطأ؟',
        modalTitle: 'مساعد التشخيص وتصحيح الأخطاء',
        modalSubtitle: 'تعرّف بدقة على سبب الخطأ وكيفية إصلاحه خطوة بخطوة.',
        close: 'إغلاق',
        allGoodTitle: 'لا توجد أخطاء',
        allGoodDesc: 'مكعبك صحيح رياضياً وجاهز للحل ثلاثي الأبعاد.',
        autoRotationTitle: 'تم العثور على تصحيح تلقائي لاتجاه الأوجه!',
        autoRotationDesc: 'ألوانك الـ 54 صحيحة، لكن تم مسح وجه أو أكثر بزاوية مدوّرة.',
        swapLrModeNote: 'تم اكتشاف اتجاه دوران معكوس بين الوجهين الأيمن والأيسر.',
        mirrorModeNote: 'تم اكتشاف انعكاس أفقي (مرآة) من الكاميرا على الأوجه الستة.',
        applyAutoRotation: 'تصحيح الاتجاه تلقائياً',
        singleFixTitle: 'تم تحديد مربع واحد خاطئ بدقة!',
        singleFixDesc: 'تعديل هذا المربع الوحيد يجعل المكعب صحيحاً وجاهزاً للحل فوراً:',
        applySingleFix: 'تصحيح بنقرة واحدة',
        swapSuggestionsTitle: 'أقرب مربعات للتحقق منها على مكعبك الحقيقي',
        swapSuggestionsDesc: 'جميع الألوان 9/9. تحقق من هذه الأزواج على مكعبك الحقيقي — تصحيح واحد منها يحل الخطأ:',
        highlightBtn: 'تحديد',
        applySwapBtn: 'تبديل',
        sameFaceTag: 'نفس الوجه',
        rowLabel: 'صف',
        colLabel: 'عمود',
        orientationTitle: 'مرجع اتجاه الأوجه الستة',
        orientationDesc: 'الأوجه الأخضر والأحمر والأزرق والبرتقالي يكون الأبيض أعلاها؛ الوجه الأبيض يكون الأزرق أعلاه؛ الوجه الأصفر يكون الأخضر أعلاه.',
        physicalNote: 'ملاحظة: إذا تفكك مكعبك الحقيقي سابقاً وتم تركيب قطعة بالمقلوب أو تدوير زاوية باليد، فلن يمكن حله دون إعادتها يدوياً.',
        guides: {
          color_counts: {
            title: 'اختلال عدد الألوان (ليس 9 لكل لون)',
            why: 'الإضاءة سببت خلطاً بين لونين متقاربين (غالباً الأحمر ↔ البرتقالي أو الأبيض ↔ الأصفر).',
            how: 'اختر اللون الناقص (-1) من اللوحة ثم انقر على المربع الخاطئ ضمن اللون الزائد (+1).',
          },
          duplicate_centers: {
            title: 'تكرار لون المركز',
            why: 'المراكز الستة ثابتة ويجب أن يكون لكل وجه لون مركز مختلف.',
            how: 'صحّح المراكز المحددة بالأحمر لتصبح الألوان الستة فريدة.',
          },
          invalid_corner: {
            title: 'زاوية مستحيلة أو مكررة',
            why: 'الزاوية تجمع لونين متقابلين أو تتكرر مرتين، وغالباً بسبب مسح وجه مدوّر 90°.',
            how: 'راجع المربعات المحددة بالأحمر على مكعبك أو اضغط زر التدوير 90° فوق الوجه.',
          },
          corner_twist: {
            title: 'التواء غير صحيح في زاوية',
            why: 'مجموع اتجاه الزوايا غير قابل للحل بسبب خطأ في لون زاوية أو تدوير وجه أو التواء فعلي باليد.',
            how: 'افحص الزوايا على مكعبك الحقيقي أو راجع الاقتراحات أعلاه.',
          },
          invalid_edge: {
            title: 'حافة مستحيلة أو مكررة',
            why: 'قطعة الحافة تحتوي على لونين متقابلين أو تظهر مرتين.',
            how: 'قارن المربعات المحددة بالأحمر بمكعبك الحقيقي وصحح اللون.',
          },
          edge_flip: {
            title: 'حافة مقلوبة (تكافؤ فردي)',
            why: 'تم عكس لوني إحدى الحواف أثناء الإدخال أو إعادة التركيب.',
            how: 'تحقق من الحواف الـ 12 على مكعبك الحقيقي وخاصة الأحمر/البرتقالي والأبيض/الأصفر.',
          },
          permutation_parity: {
            title: 'قطعتان متبادلتان (خطأ التكافؤ العام)',
            why: 'كل الألوان 9/9 والزوايا والحواف موجودة، لكن رياضياً هناك قطعتان متبادلتان بسبب تبديل مربعين أو اتجاه وجه.',
            how: 'قارن الأزواج المقترحة أعلاه مباشرة مع مكعبك الحقيقي وتأكد أن الأزرق أعلى الأبيض والأخضر أعلى الأصفر.',
          },
        },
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
      authError: 'No se pudo iniciar sesión ahora. Inténtalo de nuevo.',
      authCancelled: 'Inicio de sesión con Google cancelado.',
      authNetworkError: 'Error de red. Comprueba tu conexión a Internet e inténtalo de nuevo.',
      authSigningIn: 'Iniciando sesión con Google…',
      mandatoryGoogleNote: 'Se requiere una cuenta de Google para sincronizar tus soluciones y validar tu acceso Premium.',
      switchAccount: 'Iniciar sesión',
    },
    onboarding: {
      title: 'Elige tu idioma',
      subtitle: 'Hemos preseleccionado el idioma de tu dispositivo si es compatible. Puedes cambiarlo en cualquier momento desde Ajustes.',
      systemDetected: 'Detectado automáticamente',
      continueBtn: 'Continuar',
    },
    paywall: {
      title: 'Desbloquea Cubix Studio Premium',
      subtitle: 'Activa tu prueba gratuita de 7 días o elige el acceso de por vida para escanear y resolver cualquier cubo en 3D.',
      featureScan: 'Escáner CIELAB 6×1 por cara y multiángulo 5×3',
      featureSolver: 'Resolución óptima paso a paso en 3D en tiempo real',
      featureMultiAngle: 'Diagnóstico inteligente y reparación automática en 1 toque',
      monthlyTitle: 'Mensual',
      annualTitle: 'Anual',
      lifetimeTitle: 'Perpetuo',
      trialBadge: '7 días gratis',
      saveBadge: 'Ahorra {pct}%',
      oneTimeBadge: 'Pago único · Sin renovación',
      perMonth: '/ mes',
      perYear: '/ año',
      oneTimePriceNote: 'Acceso ilimitado de por vida',
      trialPriceDetail: '7 días gratis, luego {price}',
      ctaStartTrial: 'Iniciar prueba gratuita de 7 días',
      ctaLifetime: 'Desbloquear acceso perpetuo',
      restorePurchases: 'Restaurar compras',
      restoring: 'Restaurando compras…',
      restoreSuccess: 'Tu acceso Premium ha sido restaurado.',
      restoreEmpty: 'No se encontró ninguna suscripción ni compra activa en esta cuenta.',
      purchaseError: 'No se pudo completar la compra. Revisa tu conexión e inténtalo de nuevo.',
      legalAutoRenew: 'Tras la prueba gratuita de 7 días, la suscripción se renueva automáticamente al precio mostrado salvo cancelación al menos 24 h antes del final del periodo actual en Google Play.',
      privacyPolicy: 'Política de privacidad',
      termsOfUse: 'Condiciones de uso',
      checkingEntitlement: 'Comprobando tu acceso Premium…',
      activePremium: 'Premium activo',
    },
    settings: {
      title: 'Ajustes',
      accountSection: 'Cuenta de Google',
      subscriptionSection: 'Suscripción y acceso',
      subscriptionActive: 'Premium activo',
      subscriptionManage: 'Ver planes / Restaurar',
      preferencesSection: 'Preferencias',
      languageLabel: 'Idioma de la interfaz',
      themeLabel: 'Tema de pantalla',
      legalSection: 'Información legal',
      signOutBtn: 'Cerrar sesión',
      deleteAccountBtn: 'Eliminar mi cuenta',
      deleteConfirmTitle: '¿Eliminar tu cuenta permanentemente?',
      deleteConfirmBody: 'Esta acción es irreversible. Tu perfil y tu historial de soluciones se eliminarán permanentemente de nuestros servidores (cumplimiento Google Play). Las suscripciones activas deben cancelarse en Google Play.',
      deleteConfirmAction: 'Eliminar definitivamente',
      cancelBtn: 'Cancelar',
      deletingAccount: 'Eliminando cuenta…',
      deleteError: 'No se pudo eliminar la cuenta. Vuelve a iniciar sesión e inténtalo de nuevo.',
      resetOnboardingBtn: 'Ver pantalla de idioma otra vez',
      closeBtn: 'Cerrar',
    },
    freemium: {
      goProButton: 'Hazte Pro',
      proActiveBadge: 'Pro',
      freePlanLabel: 'Versión gratuita (con anuncios)',
      proPlanLabel: 'Versión Pro de por vida activa',
      sessionUnlockedLabel: 'Desbloqueado esta sesión',
      modalTitle: 'Mejora a Cubix Pro',
      modalSubtitle: 'Un único pago definitivo para eliminar los anuncios para siempre y desbloquear todas las funciones avanzadas.',
      lockedFeaturePrefix: 'Función Pro',
      benefitNoAds: 'Cero anuncios para siempre (sin banners, sin intersticiales ni peticiones)',
      benefitSpeed: 'Velocidad de animación 3D ultrarrápida hasta 3.0×',
      benefitPatterns: 'Patrones 3D especiales: Ajedrez, Cubo en Cubo, Superflip y Cruz',
      benefitThemes: 'Temas visuales premium y actualizaciones de por vida',
      oneTimeTag: 'Pago único de por vida · Sin suscripción',
      buyProCta: 'Desbloquear Pro de por vida ({price})',
      buyingCta: 'Procesando compra…',
      orDivider: 'o',
      watchRewardedCta: 'Ver un vídeo corto (1 sesión gratis)',
      rewardedDesc: 'Desbloquea temporalmente la velocidad 3.0× y los patrones especiales durante esta sesión.',
      rewardedActiveToast: '¡Ventajas Pro desbloqueadas para esta sesión!',
      restorePurchases: 'Restaurar compras',
      restoring: 'Comprobando Google Play…',
      restoreSuccess: 'Tu compra Pro de por vida ha sido restaurada.',
      restoreEmpty: 'No se encontró ninguna compra pro_version_lifetime en este dispositivo.',
      purchaseSuccess: '¡Cubix Pro activado! Todos los anuncios se han desactivado.',
      purchaseError: 'No se pudo completar la compra. Inténtalo de nuevo.',
      oneTimeLegal: 'Compra única no renovable mediante Google Play (pro_version_lifetime). Se sincroniza automáticamente en tus dispositivos Android.',
      adBannerLabel: 'Anuncio',
      adBannerCopy: 'Banner adaptativo AdMob — eliminado automáticamente en Versión Pro',
      adBannerRemoveCta: 'Quitar',
      interstitialTitle: 'Pausa patrocinada',
      interstitialSubtitle: 'Mostrada solo tras completar una resolución (máx. 1 cada 3 resoluciones o 3 minutos).',
      interstitialSkipIn: 'Cerrar en {sec}s',
      interstitialClose: 'Continuar',
      interstitialCapNote: 'Nunca se muestra durante el escaneo',
      rewardedModalTitle: 'Vídeo recompensado AdMob',
      rewardedModalSubtitle: 'Mira este breve anuncio hasta el final para desbloquear la velocidad 3.0× y los patrones especiales esta sesión.',
      rewardedCountdown: 'Recompensa en {sec}s…',
      rewardedClaimBtn: 'Activar ventajas (1 sesión)',
      speedProLockedHint: 'Velocidad > 1.5× exclusiva Pro (o vídeo recompensado)',
      patternsSectionTitle: 'Patrones 3D especiales',
      patternsLockedTag: 'Pro · 1 vídeo',
      patternCheckerboard: 'Ajedrez',
      patternCubeInCube: 'Cubo en Cubo',
      patternSuperflip: 'Superflip',
      patternCross: 'Cruz 6 caras',
      featureUltraSpeed: 'Velocidad ultrarrápida (3.0×)',
      featureSpecialPatterns: 'Patrones 3D especiales',
      featurePremiumThemes: 'Temas premium',
      cubeThemeLabel: 'Estilo visual',
      themeClassic: 'Clásico',
      themeCarbon: 'Carbón (Pro)',
      themePastel: 'Pastel (Pro)',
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
      methods: {
        singleFace: 'Foto por cara (6×1)',
        threeFaces: 'Foto 3 caras (5×3)',
        manualColor: 'Ajustar por color',
        adjustColorsCta: 'Ajustar por color y validar',
      },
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
      nextStepHint: 'Dirección de giro',
      calibratedTag: 'Calibrado con tus 6 centros',
      centerAligned: 'Centro alineado',
      centerExpected: 'Centro esperado',
      turnMotion: {
        start: 'Inicio · Cara frente a cámara',
        turn_left: '← Gira 90° a la IZQUIERDA',
        return_tilt_down: '← Vuelve al Verde y ↓ inclina hacia ti',
        flip_up_180: '↑ Voltea 180° hacia ARRIBA',
      },
      corner: {
        title: 'Escaneo 3D — 5 fotos de 3 caras',
        subtitle: 'Toma 5 fotos mostrando 3 caras a la vez dentro del cubo guía. La orientación queda bloqueada automáticamente y cada cara se verifica 2–3 veces al reconstruir el cubo.',
        shotProgress: 'Fotos tomadas (3 caras / foto)',
        shotLabel: 'Foto',
        captureShotBtn: 'Capturar 3 caras',
        importOneShot: 'Importar esta foto',
        importFiveShots: 'Importar 5 fotos',
        simulateShot: 'Simular toma',
        reconstructCta: 'Reconstruir y verificar cubo',
        allFiveCaptured: '¡Las 5 fotos (15 lecturas de caras) están listas — cubo reconstruido con consenso!',
        topRole: 'Arriba',
        leftRole: 'Izquierda',
        rightRole: 'Derecha',
        centersMatched: '3 centros alineados',
        coverageTitle: 'Cobertura multi-vista de las 6 caras',
        consensusLabel: 'Consenso multi-vista',
        motions: {
          start: 'Inicio · Esquina Blanco-Verde-Rojo',
          turn_left: '← Gira 90° a la IZQUIERDA (Blanco arriba)',
          flip_up_180: '↑ Voltea el cubo (Amarillo arriba)',
          turn_180: '↻ Gira 180° (Amarillo arriba)',
        },
        shotHints: [
          'Sostén Blanco arriba, Verde abajo-izquierda y Rojo abajo-derecha dentro de la guía.',
          'Mantén Blanco arriba y gira 90° a la izquierda (Rojo izquierda, Azul derecha).',
          'Mantén Blanco arriba y gira otros 90° a la izquierda (Azul izquierda, Naranja derecha).',
          'Voltea el cubo para poner Amarillo arriba, Verde abajo-izquierda y Naranja abajo-derecha.',
          'Mantén Amarillo arriba y gira 180° para mostrar Azul abajo-izquierda y Rojo abajo-derecha.',
        ],
      },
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
      help: {
        buttonLabel: 'Ayuda: ¿Cómo corregir?',
        modalTitle: 'Diagnóstico y guía de corrección',
        modalSubtitle: 'Descubre exactamente qué error tiene el cubo y cómo solucionarlo paso a paso.',
        close: 'Cerrar',
        allGoodTitle: 'Sin errores',
        allGoodDesc: 'Tu cubo es válido y está listo para resolverse en 3D.',
        autoRotationTitle: '¡Orientación correcta encontrada automáticamente!',
        autoRotationDesc: 'Tus 54 colores son correctos, solo una o más caras se escanearon giradas.',
        swapLrModeNote: 'Dirección de giro invertida detectada entre las caras Izquierda y Derecha.',
        mirrorModeNote: 'Efecto espejo horizontal de cámara detectado en las 6 caras.',
        applyAutoRotation: 'Corregir orientación automáticamente',
        singleFixTitle: '¡1 sola casilla errónea identificada!',
        singleFixDesc: 'Cambiar esta única casilla hace que el cubo sea válido de inmediato:',
        applySingleFix: 'Corregir en 1 toque',
        swapSuggestionsTitle: 'Pares de casillas prioritarios para revisar en tu cubo',
        swapSuggestionsDesc: 'Todos los colores están 9/9. Comprueba estos pares exactos en tu cubo real:',
        highlightBtn: 'Ubicar',
        applySwapBtn: 'Intercambiar',
        sameFaceTag: 'Misma cara',
        rowLabel: 'F',
        colLabel: 'C',
        orientationTitle: 'Referencia de orientación de las 6 caras',
        orientationDesc: 'Verde, Rojo, Azul y Naranja llevan Blanco arriba; la cara Blanca lleva Azul arriba; la Amarilla lleva Verde arriba.',
        physicalNote: 'Nota: si tu cubo físico se desmontó alguna vez y se rearmó con una pieza girada o intercambiada, deberá recolocarse físicamente.',
        guides: {
          color_counts: {
            title: 'Cantidad desigual de colores (no hay 9 por color)',
            why: 'La luz confundió dos colores parecidos (Rojo ↔ Naranja o Blanco ↔ Amarillo).',
            how: 'Elige el color faltante (-1) en la paleta y toca la casilla errónea del color sobrante (+1).',
          },
          duplicate_centers: {
            title: 'Dos caras tienen el mismo centro',
            why: 'Los 6 centros son fijos y deben tener 6 colores distintos.',
            how: 'Corrige los centros marcados en rojo para que sean únicos.',
          },
          invalid_corner: {
            title: 'Esquina imposible o duplicada',
            why: 'Una esquina combina colores opuestos o se repite; suele ocurrir si una cara quedó rotada 90°.',
            how: 'Comprueba las casillas en rojo en tu cubo real o pulsa el botón 90° de esa cara.',
          },
          corner_twist: {
            title: 'Esquina girada imposible',
            why: 'La suma de orientación de las 8 esquinas no es válida (sticker mal leído, cara rotada o esquina torcida a mano).',
            how: 'Revisa las esquinas en tu cubo físico o los pares sugeridos arriba.',
          },
          invalid_edge: {
            title: 'Arista imposible o duplicada',
            why: 'Una arista tiene dos colores opuestos o aparece duplicada.',
            how: 'Inspecciona las casillas marcadas en rojo en tu cubo real y corrige el color.',
          },
          edge_flip: {
            title: 'Arista volteada (paridad impar)',
            why: 'Los dos colores de una arista están invertidos.',
            how: 'Verifica las 12 aristas con tu cubo real, en especial Rojo/Naranja y Blanco/Amarillo.',
          },
          permutation_parity: {
            title: 'Dos piezas intercambiadas (paridad global)',
            why: 'Los 9/9 colores, 8 esquinas y 12 aristas existen, pero dos piezas están permutadas por dos casillas intercambiadas o una cara rotada.',
            how: 'Compara los pares sugeridos arriba (Fila/Columna) con tu cubo físico y verifica Azul arriba del Blanco y Verde arriba del Amarillo.',
          },
        },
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
      authError: 'Anmeldung derzeit nicht möglich. Bitte erneut versuchen.',
      authCancelled: 'Google-Anmeldung wurde abgebrochen.',
      authNetworkError: 'Netzwerkfehler. Bitte prüfe deine Internetverbindung und versuche es erneut.',
      authSigningIn: 'Anmeldung mit Google läuft…',
      mandatoryGoogleNote: 'Ein Google-Konto ist erforderlich, um deine Lösungen und deinen Premium-Zugang zu synchronisieren.',
      switchAccount: 'Anmelden',
    },
    onboarding: {
      title: 'Wähle deine Sprache',
      subtitle: 'Wir haben die Sprache deines Geräts vorausgewählt, sofern unterstützt. Du kannst sie jederzeit in den Einstellungen ändern.',
      systemDetected: 'Automatisch erkannt',
      continueBtn: 'Weiter',
    },
    paywall: {
      title: 'Cubix Studio Premium freischalten',
      subtitle: 'Starte deine 7-tägige kostenlose Testphase oder wähle dauerhaften Zugang für 3D-Lösungen ohne Limits.',
      featureScan: 'CIELAB-kalibrierter 6×1- und 5×3-Mehrwinkel-Scanner',
      featureSolver: 'Optimale Schritt-für-Schritt-Lösung in Echtzeit-3D',
      featureMultiAngle: 'Intelligente Fehlerdiagnose & 1-Tipp-Reparatur',
      monthlyTitle: 'Monatlich',
      annualTitle: 'Jährlich',
      lifetimeTitle: 'Dauerhaft',
      trialBadge: '7 Tage kostenlos',
      saveBadge: '{pct}% sparen',
      oneTimeBadge: 'Einmalzahlung · Keine Verlängerung',
      perMonth: '/ Monat',
      perYear: '/ Jahr',
      oneTimePriceNote: 'Unbegrenzter lebenslanger Zugang',
      trialPriceDetail: '7 Tage kostenlos, danach {price}',
      ctaStartTrial: '7-tägige kostenlose Testphase starten',
      ctaLifetime: 'Dauerhaften Zugang freischalten',
      restorePurchases: 'Käufe wiederherstellen',
      restoring: 'Käufe werden wiederhergestellt…',
      restoreSuccess: 'Dein Premium-Zugang wurde wiederhergestellt.',
      restoreEmpty: 'Für dieses Konto wurde kein aktives Abo oder Kauf gefunden.',
      purchaseError: 'Der Kauf konnte nicht abgeschlossen werden. Bitte prüfe deine Verbindung.',
      legalAutoRenew: 'Nach der 7-tägigen kostenlosen Testphase verlängert sich das Abo automatisch zum angezeigten Preis, sofern es nicht mindestens 24 Stunden vor Ablauf in den Google-Play-Einstellungen gekündigt wird.',
      privacyPolicy: 'Datenschutzerklärung',
      termsOfUse: 'Nutzungsbedingungen',
      checkingEntitlement: 'Premium-Zugang wird geprüft…',
      activePremium: 'Premium aktiv',
    },
    settings: {
      title: 'Einstellungen',
      accountSection: 'Google-Konto',
      subscriptionSection: 'Abo & Zugang',
      subscriptionActive: 'Premium aktiv',
      subscriptionManage: 'Tarife ansehen / Wiederherstellen',
      preferencesSection: 'Präferenzen',
      languageLabel: 'Sprache der Oberfläche',
      themeLabel: 'Anzeigedesign',
      legalSection: 'Rechtliches',
      signOutBtn: 'Abmelden',
      deleteAccountBtn: 'Konto löschen',
      deleteConfirmTitle: 'Konto dauerhaft löschen?',
      deleteConfirmBody: 'Diese Aktion kann nicht rückgängig gemacht werden. Dein Profil und dein Lösungsverlauf werden dauerhaft gelöscht (Google-Play-Konformität). Aktive Abos müssen über Google Play gekündigt werden.',
      deleteConfirmAction: 'Dauerhaft löschen',
      cancelBtn: 'Abbrechen',
      deletingAccount: 'Konto wird gelöscht…',
      deleteError: 'Konto konnte nicht gelöscht werden. Bitte melde dich erneut an und versuche es noch einmal.',
      resetOnboardingBtn: 'Sprachauswahl erneut anzeigen',
      closeBtn: 'Schließen',
    },
    freemium: {
      goProButton: 'Pro holen',
      proActiveBadge: 'Pro',
      freePlanLabel: 'Kostenlose Version (mit Werbung)',
      proPlanLabel: 'Pro-Version dauerhaft aktiv',
      sessionUnlockedLabel: 'Für diese Sitzung aktiv',
      modalTitle: 'Upgrade auf Cubix Pro',
      modalSubtitle: 'Eine einzige Einmalzahlung, um Werbung dauerhaft zu entfernen und alle Profi-Funktionen freizuschalten.',
      lockedFeaturePrefix: 'Pro-Funktion',
      benefitNoAds: 'Keine Werbung (keine Banner, keine Interstitials, null Werbeanfragen)',
      benefitSpeed: 'Ultraschnelle 3D-Animation bis zu 3.0× im Lösungsplayer',
      benefitPatterns: 'Spezielle 3D-Muster: Schachbrett, Würfel im Würfel, Superflip & Kreuz',
      benefitThemes: 'Premium-Designs und lebenslange Updates inklusive',
      oneTimeTag: 'Einmaliger Kauf · Kein Abo',
      buyProCta: 'Pro dauerhaft freischalten ({price})',
      buyingCta: 'Kauf wird verarbeitet…',
      orDivider: 'oder',
      watchRewardedCta: 'Kurzes Video ansehen (1 Sitzung gratis)',
      rewardedDesc: 'Schaltet 3.0× Geschwindigkeit und Spezialmuster für diese Sitzung frei.',
      rewardedActiveToast: 'Pro-Vorteile für diese Sitzung freigeschaltet!',
      restorePurchases: 'Käufe wiederherstellen',
      restoring: 'Prüfe Google Play…',
      restoreSuccess: 'Dein dauerhafter Pro-Kauf wurde wiederhergestellt.',
      restoreEmpty: 'Kein Kauf pro_version_lifetime auf diesem Gerät gefunden.',
      purchaseSuccess: 'Cubix Pro aktiviert! Alle Anzeigen wurden dauerhaft deaktiviert.',
      purchaseError: 'Kauf konnte nicht abgeschlossen werden. Bitte erneut versuchen.',
      oneTimeLegal: 'Einmaliger, nicht erneuerbarer Kauf über Google Play (pro_version_lifetime). Wird automatisch auf deinen Android-Geräten synchronisiert.',
      adBannerLabel: 'Anzeige',
      adBannerCopy: 'Adaptives AdMob-Banner — in der Pro-Version automatisch entfernt',
      adBannerRemoveCta: 'Entfernen',
      interstitialTitle: 'Gesponserte Pause',
      interstitialSubtitle: 'Wird nur nach einer abgeschlossenen Lösung gezeigt (max. 1 alle 3 Lösungen oder 3 Minuten).',
      interstitialSkipIn: 'Schließen in {sec}s',
      interstitialClose: 'Weiter',
      interstitialCapNote: 'Niemals während des Kamera-Scans',
      rewardedModalTitle: 'AdMob Prämienvideo',
      rewardedModalSubtitle: 'Sieh dir dieses kurze Video vollständig an, um 3.0× Tempo und Spezialmuster für diese Sitzung freizuschalten.',
      rewardedCountdown: 'Belohnung in {sec}s…',
      rewardedClaimBtn: 'Vorteile für 1 Sitzung aktivieren',
      speedProLockedHint: 'Tempo > 1.5× erfordert Pro (oder Prämienvideo)',
      patternsSectionTitle: 'Spezielle 3D-Muster',
      patternsLockedTag: 'Pro · 1 Video',
      patternCheckerboard: 'Schachbrett',
      patternCubeInCube: 'Würfel im Würfel',
      patternSuperflip: 'Superflip',
      patternCross: '6-Seiten-Kreuz',
      featureUltraSpeed: 'Ultraschnelles Tempo (3.0×)',
      featureSpecialPatterns: 'Spezielle 3D-Muster',
      featurePremiumThemes: 'Premium-Designs',
      cubeThemeLabel: 'Stil',
      themeClassic: 'Klassisch',
      themeCarbon: 'Karbon (Pro)',
      themePastel: 'Pastell (Pro)',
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
      methods: {
        singleFace: '1 Seite / Foto (6)',
        threeFaces: '3 Seiten / Foto (5)',
        manualColor: 'Nach Farbe anpassen',
        adjustColorsCta: 'Farben anpassen & prüfen',
      },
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
      nextStepHint: 'Drehrichtung',
      calibratedTag: 'Auf deine 6 Zentren kalibriert',
      centerAligned: 'Mitte ausgerichtet',
      centerExpected: 'Erwartete Mitte',
      turnMotion: {
        start: 'Start · Seite zur Kamera',
        turn_left: '← Würfel 90° nach LINKS drehen',
        return_tilt_down: '← Zurück zu Grün, dann ↓ zu dir kippen',
        flip_up_180: '↑ Würfel 180° nach OBEN kippen',
      },
      corner: {
        title: '3D-Eckenscan — 5 Fotos × 3 Seiten',
        subtitle: 'Mache 5 Eckfotos mit je 3 sichtbaren Seiten im Drahtgitter. Die Ausrichtung ist automatisch gesperrt und jede Seite wird 2–3× für die Rekonstruktion geprüft.',
        shotProgress: 'Fotos aufgenommen (3 Seiten / Foto)',
        shotLabel: 'Foto',
        captureShotBtn: '3 Seiten erfassen',
        importOneShot: 'Foto importieren',
        importFiveShots: '5 Fotos importieren',
        simulateShot: 'Aufnahme simulieren',
        reconstructCta: 'Würfel rekonstruieren & prüfen',
        allFiveCaptured: 'Alle 5 Fotos (15 Seitenansichten) erfasst — Würfel erfolgreich rekonstruiert!',
        topRole: 'Oben',
        leftRole: 'Links',
        rightRole: 'Rechts',
        centersMatched: 'Alle 3 Zentren erkannt',
        coverageTitle: 'Multi-View-Abdeckung aller 6 Seiten',
        consensusLabel: 'Multi-View-Übereinstimmung',
        motions: {
          start: 'Start · Ecke Weiß-Grün-Rot',
          turn_left: '← 90° nach LINKS drehen (Weiß oben)',
          flip_up_180: '↑ Würfel umdrehen (Gelb oben)',
          turn_180: '↻ 180° drehen (Gelb oben)',
        },
        shotHints: [
          'Halte Weiß oben, Grün unten-links und Rot unten-rechts im 3-Seiten-Rahmen.',
          'Lasse Weiß oben und drehe 90° nach links (Rot links, Blau rechts).',
          'Lasse Weiß oben und drehe erneut 90° nach links (Blau links, Orange rechts).',
          'Drehe den Würfel um: Gelb oben, Grün unten-links und Orange unten-rechts.',
          'Lasse Gelb oben und drehe 180° für Blau unten-links und Rot unten-rechts.',
        ],
      },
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
      help: {
        buttonLabel: 'Hilfe: Wie beheben?',
        modalTitle: 'Diagnose & Korrekturhilfe',
        modalSubtitle: 'Sieh genau, welcher Fehler vorliegt und wie du ihn Schritt für Schritt behebst.',
        close: 'Schließen',
        allGoodTitle: 'Keine Fehler gefunden',
        allGoodDesc: 'Dein Würfel ist mathematisch gültig und bereit für die 3D-Lösung.',
        autoRotationTitle: 'Automatische Seitenausrichtung gefunden!',
        autoRotationDesc: 'Alle 54 Farben stimmen — eine oder mehrere Seiten wurden lediglich gedreht gescannt.',
        swapLrModeNote: 'Umgekehrte Drehrichtung erkannt: Links und Rechts wurden vertauscht gescannt.',
        mirrorModeNote: 'Horizontale Kameraspiegelung auf den 6 Seiten erkannt.',
        applyAutoRotation: 'Ausrichtung automatisch korrigieren',
        singleFixTitle: 'Genau 1 fehlerhaftes Feld gefunden!',
        singleFixDesc: 'Das Ändern dieses einen Feldes macht den Würfel sofort gültig und lösbar:',
        applySingleFix: 'Mit 1 Klick beheben',
        swapSuggestionsTitle: 'Wahrscheinlichste Felder zum Prüfen an deinem Würfel',
        swapSuggestionsDesc: 'Alle Farben sind 9/9. Prüfe diese exakten Paare am echten Würfel:',
        highlightBtn: 'Anzeigen',
        applySwapBtn: 'Tauschen',
        sameFaceTag: 'Gleiche Seite',
        rowLabel: 'Z',
        colLabel: 'S',
        orientationTitle: 'Ausrichtung der 6 Seiten',
        orientationDesc: 'Grün, Rot, Blau & Orange haben Weiß oben; Weiß hat Blau oben; Gelb hat Grün oben.',
        physicalNote: 'Hinweis: Falls dein echter Würfel einmal auseinanderfiel und verdreht zusammengesetzt wurde, muss der Stein physisch korrigiert werden.',
        guides: {
          color_counts: {
            title: 'Ungleiche Farbanzahl (nicht 9 pro Farbe)',
            why: 'Das Raumlicht hat zwei ähnliche Farben verwechselt (oft Rot ↔ Orange oder Weiß ↔ Gelb).',
            how: 'Wähle die fehlende Farbe (-1) in der Palette und tippe auf ein falsch erkanntes Feld der überschüssigen Farbe (+1).',
          },
          duplicate_centers: {
            title: 'Doppeltes Mittelfeld',
            why: 'Die 6 Mittelfelder sind fest und müssen 6 verschiedene Farben haben.',
            how: 'Korrigiere die rot markierten Zentren, sodass alle 6 eindeutig sind.',
          },
          invalid_corner: {
            title: 'Unmögliche oder doppelte Ecke',
            why: 'Eine Ecke kombiniert gegenüberliegende Farben oder existiert doppelt — oft durch eine um 90° gedrehte Seite.',
            how: 'Prüfe die rot markierten Felder am echten Würfel oder nutze den 90°-Drehbutton.',
          },
          corner_twist: {
            title: 'Verdrehte Ecke (Ecken-Parität)',
            why: 'Die Ausrichtungssumme der 8 Ecken ist unmöglich (falscher Farbwert, gedrehte Seite oder physisch verdrehte Ecke).',
            how: 'Prüfe die Ecken am echten Würfel oder die Vorschläge oben.',
          },
          invalid_edge: {
            title: 'Unmögliche oder doppelte Kante',
            why: 'Eine Kante kombiniert gegenüberliegende Farben oder kommt doppelt vor.',
            how: 'Vergleiche die rot markierten Kantenfelder mit deinem echten Würfel.',
          },
          edge_flip: {
            title: 'Umgedrehte Kante (ungerade Parität)',
            why: 'Die zwei Farben einer Kante wurden vertauscht gelesen.',
            how: 'Prüfe die 12 Kanten am echten Würfel, besonders Rot/Orange und Weiß/Gelb.',
          },
          permutation_parity: {
            title: 'Zwei Steine vertauscht (globale Parität)',
            why: 'Alle 9/9 Farben, 8 Ecken und 12 Kanten sind vorhanden, aber zwei Steine sind vertauscht.',
            how: 'Vergleiche die oben vorgeschlagenen Paare (Zeile/Spalte) mit deinem echten Würfel und prüfe Blau über Weiß sowie Grün über Gelb.',
          },
        },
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
