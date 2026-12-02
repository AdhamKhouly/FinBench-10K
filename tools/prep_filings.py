"""Convert an EDGAR inline-XBRL 10-K to plain text, rendering each <table> row
as a single pipe-delimited line inside [TABLE]...[/TABLE].

Usage: python3 tools/prep_filings.py frozen/<filing>.htm frozen/<name>.txt

Based on the 16 Nov feasibility prototype (html_to_text.py). Changes since then:
  - a closing ")" is no longer appended to labels such as "(Increase) decrease in
    inventories" (the old rule fired only on such labels);
  - signs split across inline tags are closed up: "( 1,207 )" -> "(1,207)",
    "- 2.9%" -> "-2.9%", "3.000 % Senior Notes" -> "3.000% Senior Notes";
  - the output is always written as UTF-8 with "\n" line endings."""
import sys, re, hashlib, warnings
from bs4 import XMLParsedAsHTMLWarning
warnings.filterwarnings('ignore', category=XMLParsedAsHTMLWarning)
from bs4 import BeautifulSoup

src, out = sys.argv[1], sys.argv[2]
raw = open(src, 'rb').read()
print('sha256', hashlib.sha256(raw).hexdigest())
soup = BeautifulSoup(raw, 'lxml')
for t in soup(['script', 'style']): t.decompose()
hidden = soup.find_all(style=re.compile(r'display:\s*none'))
for h in hidden: h.decompose()          # ix:header block with hidden facts

def clean(s): return re.sub(r'\s+', ' ', s.replace('\xa0', ' ')).strip()

def tighten(c):
    """Remove spaces that get_text(' ') puts between a number and its sign."""
    c = re.sub(r'\(\s+(?=[\d.])', '(', c)        # "( 145" -> "(145"
    c = re.sub(r'(?<=\d)\s+(?=[)%])', '', c)      # "145 )" -> "145)", "11.09 %" -> "11.09%"
    c = re.sub(r'^-\s+(?=[\d.])', '-', c)         # "- 2.9%" -> "-2.9%"
    return c

for tbl in soup.find_all('table'):
    lines = []
    for tr in tbl.find_all('tr'):
        cells = [clean(td.get_text(' ')) for td in tr.find_all(['td', 'th'])]
        merged = []
        for c in cells:
            if c in ('%', ')') and merged: merged[-1] += c   # keep units/closing parens with the number
            elif c not in ('', '$'): merged.append(c)
        cells = [tighten(c) for c in merged]
        if cells: lines.append('| ' + ' | '.join(cells) + ' |')
    tbl.replace_with(soup.new_string('\n[TABLE]\n' + '\n'.join(lines) + '\n[/TABLE]\n'))

for br in soup.find_all('br'): br.replace_with('\n')
for blk in soup.find_all(['p', 'div', 'li', 'h1', 'h2', 'h3', 'h4']):
    blk.insert_after(soup.new_string('\n'))
text = soup.get_text()
text = re.sub(r'[ \t\xa0]+', ' ', text)
text = re.sub(r'\n\s*\n+', '\n\n', text).strip()
open(out, 'w', encoding='utf-8', newline='\n').write(text)
print('chars', len(text), 'approx_tokens(chars/4)', len(text)//4, 'tables', text.count('[TABLE]'))
