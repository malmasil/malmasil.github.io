# 데이터 출처와 라이선스

| 파일 | 출처 | 라이선스 |
|---|---|---|
| `ja.json` | JMdict (Electronic Dictionary Research and Development Group), jmdict-simplified 3.6.2 (2026-12-21) | CC BY-SA 4.0 |
| `ja.json`, `zh.json`, `hanja.json`의 단계 | 국립국어원 「한국어 학습용 어휘 목록」 (2003): https://www.korean.go.kr/front_eng/down/down_02V.do?etc_seq=70 | 공공누리 제1유형 (출처 표시) |
| `en.json`의 단계 | 교육부 고시 제2022-33호 [별책 14] 영어과 교육과정 기본 어휘: https://www.goe.go.kr/resource/old/BBSMSTR_000000030136/BBS_202307111028067791.pdf | 낱말의 학교급만 참고 (목록은 넣지 않음) |
| `hanja.json`의 단계 | 위키낱말사전 「부록:한문 교육용 기초 한자 1800」: https://ko.wiktionary.org/wiki/부록:한문_교육용_기초_한자_1800 | CC BY-SA. 글자의 학교급만 참고 (목록은 넣지 않음) |
| `hanja-story.json` | 《설문해자》 (https://github.com/shuowenjiezi/shuowen, Apache 2.0)와 Make Me a Hanzi `dictionary.txt` (https://github.com/skishore/makemeahanzi, LGPL 3 이상) | 두 자료의 풀이가 서로 맞는지 대조하는 데만 썼고, 글은 우리말로 새로 씀 (자료는 넣지 않음) |
| `zh.json`의 단계 | complete-hsk-vocabulary: https://github.com/drkameleon/complete-hsk-vocabulary | MIT, Copyright (c) 2026 Yanis Zafirópulos |
| `zh.json` | CC-CEDICT (MDBG), cedict-json 1.3.20251213 | CC BY-SA 4.0 |

- 바꾼 점: 말마실 사전의 한자어와 겹치는 낱말만 고르고, 뜻이 같은지 검토하고, 한글 발음과 한국어 뜻을 더했다.
- 두 파일은 원본과 같은 CC BY-SA 4.0으로 배포한다: https://creativecommons.org/licenses/by-sa/4.0/
- 원본: https://www.edrdg.org/jmdict/j_jmdict.html , https://www.mdbg.net/chinese/dictionary?page=cc-cedict
- `ja/zh/en.json`의 표현과 문장(`t`), `sayings.json`, `reading.json`은 말마실에서 직접 썼다. 읽는 법은 kuromoji, pinyin-pro, unicode-hanja-readings로 대조했다 (자료는 넣지 않음).
- 나머지 파일은 말마실에서 직접 만들었다.
