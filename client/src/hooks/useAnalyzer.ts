import { useCallback, useEffect, useRef, useState } from 'react';
import type { AnalyzeResponse } from '@shared/types';
import { analyzePhotos, ApiFailure } from '../lib/api';
import { toPicked, validate, type Picked } from '../lib/files';

export type Phase = 'pick' | 'analyzing' | 'done';

export function useAnalyzer() {
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [phase, setPhase] = useState<Phase>('pick');
  const [uploadFraction, setUploadFraction] = useState(0);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  // Free object URLs when the page closes.
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const addFiles = useCallback((files: File[]) => {
    setError(null);
    const { accepted, problems } = validate(files, photosRef.current.length);
    setNotices(problems);
    if (accepted.length) setPhotos((cur) => [...cur, ...accepted.map(toPicked)]);
  }, []);

  const removePhoto = useCallback((id: string) => {
    setPhotos((cur) => {
      const gone = cur.find((p) => p.id === id);
      if (gone) URL.revokeObjectURL(gone.url);
      return cur.filter((p) => p.id !== id);
    });
    setNotices([]);
  }, []);

  const analyze = useCallback(async () => {
    const current = photosRef.current;
    if (!current.length) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    setNotices([]);
    setUploadFraction(0);
    setPhase('analyzing');
    try {
      const res = await analyzePhotos(current.map((p) => p.file), setUploadFraction, controller.signal);
      setResult(res);
      setPhase('done');
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setError(e instanceof ApiFailure ? e.message : 'Something went wrong. Please try again.');
      setPhase('pick');
    }
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    setPhase('pick');
  }, []);

  const reset = useCallback(() => {
    photosRef.current.forEach((p) => URL.revokeObjectURL(p.url));
    setPhotos([]);
    setResult(null);
    setError(null);
    setNotices([]);
    setPhase('pick');
  }, []);

  const backToPicking = useCallback(() => {
    setResult(null);
    setPhase('pick');
  }, []);

  return { photos, phase, uploadFraction, result, error, notices, addFiles, removePhoto, analyze, cancel, reset, backToPicking };
}
