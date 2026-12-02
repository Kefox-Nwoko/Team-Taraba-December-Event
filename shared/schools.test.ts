import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GRADUATION_CLASSES,
  isValidGraduationClass,
  isValidUnitySchool,
  UNITY_SCHOOL_GROUPS,
  UNITY_SCHOOLS,
} from './schools.ts';

test('UNITY_SCHOOLS contains unique official Federal Unity Colleges including FGCs, FGGCs, FSTCs, King\'s & Queen\'s', () => {
  assert.ok(UNITY_SCHOOLS.length >= 115);
  assert.equal(new Set(UNITY_SCHOOLS).size, UNITY_SCHOOLS.length);
  assert.equal(UNITY_SCHOOL_GROUPS.length, 6);

  assert.equal(isValidUnitySchool("King's College, Lagos"), true);
  assert.equal(isValidUnitySchool("Queen's College, Yaba, Lagos"), true);
  assert.equal(isValidUnitySchool('FGC Wukari'), true);
  assert.equal(isValidUnitySchool('FGGC Jalingo'), true);
  assert.equal(isValidUnitySchool('FSTC Jalingo'), true);
  assert.equal(isValidUnitySchool('FGC Port Harcourt'), true);
  assert.equal(isValidUnitySchool('FGGC Abuloma'), true);
  assert.equal(isValidUnitySchool('FSTC Yaba, Lagos'), true);
  assert.equal(isValidUnitySchool('Federal Science College, Ogoja'), true);
  assert.equal(isValidUnitySchool('Unknown Random School'), false);
});

test('GRADUATION_CLASSES spans 1960 to 2026 descending and validates properly', () => {
  assert.equal(GRADUATION_CLASSES[0], '2026');
  assert.equal(GRADUATION_CLASSES[GRADUATION_CLASSES.length - 1], '1960');
  assert.equal(isValidGraduationClass('2004'), true);
  assert.equal(isValidGraduationClass('1960'), true);
  assert.equal(isValidGraduationClass('2026'), true);
  assert.equal(isValidGraduationClass('1959'), false);
  assert.equal(isValidGraduationClass('abcd'), false);
});
