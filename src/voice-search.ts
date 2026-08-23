import { Capacitor } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const speechWindow = window as typeof window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };

  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null;
}

export function isVoiceSearchSupported() {
  return Capacitor.isNativePlatform() || Boolean(getSpeechRecognitionConstructor());
}

async function startNativeVoiceSearch(input: {
  onTranscript: (text: string) => void;
  onEnd: () => void;
  onError: (message: string) => void;
}) {
  try {
    const available = await SpeechRecognition.available();
    if (!available.available) {
      input.onError('El reconocimiento de voz no está disponible en este dispositivo.');
      return;
    }

    const permission = await SpeechRecognition.requestPermissions();
    if (permission.speechRecognition !== 'granted') {
      input.onError('Activa el permiso de micrófono para esta APK en Android e intenta de nuevo.');
      return;
    }

    const result = await SpeechRecognition.start({
      language: 'es-CO',
      maxResults: 3,
      partialResults: false,
      popup: true,
      prompt: 'Di el plato, categoría o valor que quieres buscar',
    });

    const transcript = result.matches?.find((match) => match.trim())?.trim() ?? '';
    if (transcript) {
      input.onTranscript(transcript);
    } else {
      input.onError('No se detectó una búsqueda por voz.');
    }
  } catch {
    input.onError('No se pudo iniciar el micrófono offline. Revisa permisos y descarga el idioma español sin conexión en Android.');
  } finally {
    input.onEnd();
  }
}

async function requestMicrophoneAccess() {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return true;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return true;
  } catch {
    return false;
  }
}

export function startVoiceSearch(input: {
  onTranscript: (text: string) => void;
  onEnd: () => void;
  onError: (message: string) => void;
}) {
  if (Capacitor.isNativePlatform()) {
    void startNativeVoiceSearch(input);
    return () => {
      void SpeechRecognition.stop().catch(() => undefined);
    };
  }

  const Constructor = getSpeechRecognitionConstructor();
  if (!Constructor) {
    input.onError('La búsqueda por voz no está disponible en este navegador o WebView.');
    input.onEnd();
    return () => undefined;
  }

  const recognition = new Constructor();
  recognition.lang = 'es-CO';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
    if (transcript) {
      input.onTranscript(transcript);
    }
  };

  recognition.onerror = (event) => {
    const reason = event.error === 'not-allowed'
      ? 'Permiso de micrófono denegado.'
      : 'No se pudo escuchar la búsqueda por voz.';
    input.onError(reason);
  };

  recognition.onend = () => {
    input.onEnd();
  };

  void (async () => {
    const hasMicrophoneAccess = await requestMicrophoneAccess();
    if (!hasMicrophoneAccess) {
      input.onError('Activa el permiso de micrófono para esta APK en Android e intenta de nuevo.');
      input.onEnd();
      return;
    }

    try {
      recognition.start();
    } catch {
      input.onError('No se pudo iniciar el micrófono.');
      input.onEnd();
    }
  })();

  return () => recognition.stop();
}
