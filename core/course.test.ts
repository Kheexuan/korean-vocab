import { describe, expect, it } from 'vitest';
import { COURSES, courseFromStorage } from './course';

describe('courses', () => {
  it('keeps Korean where it always was', () => {
    expect(COURSES.ko.dataPath).toBe('./');
    expect(COURSES.ko.storeKey).toBe('progress');
  });
  it('puts Chinese in its own folder and record', () => {
    expect(COURSES.zh.dataPath).toBe('./courses/zh/');
    expect(COURSES.zh.storeKey).toBe('progress:zh');
    expect(COURSES.zh.meaningLangs).toEqual(['en']);
  });
  it('reads the saved course, defaulting to Korean', () => {
    expect(courseFromStorage(null)).toBe('ko');
    expect(courseFromStorage('zh')).toBe('zh');
    expect(courseFromStorage('fr')).toBe('ko');
  });
});
