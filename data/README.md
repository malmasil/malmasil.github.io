# 데이터 출처와 라이선스

| 파일 | 출처 | 라이선스 |
|---|---|---|
| `ja.json` | JMdict (Electronic Dictionary Research and Development Group), jmdict-simplified 3.6.2 (2026-12-21) | CC BY-SA 4.0 |
| `ja.json`, `zh.json`의 단계, `hanja.json`의 예시 낱말 일부 | 국립국어원 「한국어 학습용 어휘 목록」 (2003): https://www.korean.go.kr/front_eng/down/down_02V.do?etc_seq=70 | 공공누리 제1유형 (출처 표시) |
| `en-words.json`의 낱말과 단계, `en.json`의 단계 | 교육부 고시 제2022-33호 [별책 14] 영어과 교육과정 기본 어휘: https://www.goe.go.kr/resource/old/BBSMSTR_000000030136/BBS_202307111028067791.pdf | 어떤 낱말을 넣고 어느 단계에 둘지 참고. 뜻과 한글 발음은 직접 썼고, 원문의 표는 넣지 않음 |
| `en-words.json`의 특급 낱말 고르기 | Octanove Vocabulary Profile C1/C2 1.0 (Octanove Labs): https://github.com/openlanguageprofiles/olp-en-cefrj | CC BY-SA 4.0. 뜻과 한글 발음은 직접 씀 |
| `en-words.json`의 `near` | JMdict, jmdict-simplified 3.6.2 (영어 풀이가 나란히 적힌 낱말끼리) | CC BY-SA 4.0 |
| `en-words.json` 한글 발음 점검 | CMUdict: https://github.com/cmusphinx/cmudict | 대조에만 씀 (자료는 넣지 않음) |
| `hanja.json`의 단계 | hanja-grade-dataset: https://github.com/rycont/hanja-grade-dataset | 글자가 몇 급인지만 참고. 급수 배정은 한국어문회의 것이고, 공식 사이트(www.hanja.re.kr)와는 대조하지 못했다 |
| `hanja.json`의 뜻·예시 낱말 | libhangul `hanja.txt`: https://github.com/libhangul/libhangul | BSD 3-Clause, Copyright (c) 2005,2006 Choe Hwanjin (전문은 `app/licenses.txt`). 뜻을 고르고 고쳐 씀 |
| `hanja-story.json` | 《설문해자》 (https://github.com/shuowenjiezi/shuowen, Apache 2.0)와 Make Me a Hanzi `dictionary.txt` (https://github.com/skishore/makemeahanzi, LGPL 3 이상) | 두 자료의 풀이가 서로 맞는지 대조하는 데만 썼고, 글은 우리말로 새로 씀 (자료는 넣지 않음) |
| `ja-words.json`의 낱말·읽는 법·급수 | yomitan-jlpt-vocab: https://github.com/stephenmk/yomitan-jlpt-vocab (Jonathan Waller의 JLPT 목록 http://www.tanos.co.uk/jlpt/ 을 정리한 것) | CC BY-SA 4.0 (원래 목록은 CC BY) |
| `ja-words.json`의 표기 확인과 `near` | JMdict, jmdict-simplified 3.6.2 (2026-12-21) | CC BY-SA 4.0 |
| `zh-words.json`의 낱말·병음·급수, `zh.json`의 단계 | complete-hsk-vocabulary: https://github.com/drkameleon/complete-hsk-vocabulary | MIT, Copyright (c) 2026 Yanis Zafirópulos (전문은 `app/licenses.txt`) |
| `zh.json`, `zh-words.json`의 `near` | CC-CEDICT (MDBG), cedict-json 1.3.20251213 | CC BY-SA 4.0 |

- `dict-words.json`의 뜻과 예문은 말마실에서 직접 썼다. 단계도 직접 정했다. 한자 표기는 kengdic, 국립국어원 목록, 위키낱말사전, CC-CEDICT, JMdict와 대조에만 썼다 (자료는 넣지 않음).
- `zh-words.json`, `ja-words.json`, `en-words.json`과 `ja.json`·`en.json`의 새 낱말은 한국어 뜻을 말마실에서 직접 썼다 (원어민 검토는 받지 못함).
- 바꾼 점: 손으로 고른 낱말은 말마실 사전의 한자어와 겹치는 것에서 고르고, 뜻이 같은지 검토하고, 한글 발음과 한국어 뜻을 더했다.
- `ja.json`, `ja-words.json`, `zh.json`, `zh-words.json`, `en-words.json`은 원본과 같은 CC BY-SA 4.0으로 배포한다: https://creativecommons.org/licenses/by-sa/4.0/
- 원본: https://www.edrdg.org/jmdict/j_jmdict.html , https://www.mdbg.net/chinese/dictionary?page=cc-cedict
- `ja/zh/en.json`의 표현과 문장(`t`), `sayings.json`, `reading.json`은 말마실에서 직접 썼다. 읽는 법은 kuromoji, pinyin-pro, unicode-hanja-readings로 대조했다 (자료는 넣지 않음).
- 나머지 파일은 말마실에서 직접 만들었다.
