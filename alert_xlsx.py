"""Fixed alert workbook format, using only ZIP and SpreadsheetML from stdlib."""
import io
import posixpath
import re
import zipfile
import zlib
import xml.etree.ElementTree as ET

SHEET_NAME = '预警导入'
MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
RELS = 'http://schemas.openxmlformats.org/package/2006/relationships'
DOC_RELS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
TYPES = 'http://schemas.openxmlformats.org/package/2006/content-types'
MAX_BYTES = 1_000_000
MAX_ROWS = 2000
NS = {'s': MAIN}


def template(columns):
 """A real, header-only .xlsx; column text styles preserve IDs and ISO times."""
 sheet = ET.Element('worksheet', xmlns=MAIN)
 cols = ET.SubElement(sheet, 'cols')
 ET.SubElement(cols, 'col', min='1', max=str(len(columns)), width='30', customWidth='1', style='1')
 row = ET.SubElement(ET.SubElement(sheet, 'sheetData'), 'row', r='1')
 for index, title in enumerate(columns):
  cell = ET.SubElement(row, 'c', r=chr(65+index)+'1', t='inlineStr', s='1')
  ET.SubElement(ET.SubElement(cell, 'is'), 't').text = title
 parts = {
  '[Content_Types].xml': f'''<Types xmlns="{TYPES}">
   <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
   <Default Extension="xml" ContentType="application/xml"/>
   <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
   <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
   <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  </Types>''',
  '_rels/.rels': f'''<Relationships xmlns="{RELS}"><Relationship Id="rId1" Type="{DOC_RELS}/officeDocument" Target="xl/workbook.xml"/></Relationships>''',
  'xl/workbook.xml': f'''<workbook xmlns="{MAIN}" xmlns:r="{DOC_RELS}"><sheets><sheet name="{SHEET_NAME}" sheetId="1" r:id="rId1"/></sheets></workbook>''',
  'xl/_rels/workbook.xml.rels': f'''<Relationships xmlns="{RELS}">
   <Relationship Id="rId1" Type="{DOC_RELS}/worksheet" Target="worksheets/sheet1.xml"/>
   <Relationship Id="rId2" Type="{DOC_RELS}/styles" Target="styles.xml"/>
  </Relationships>''',
  'xl/styles.xml': f'''<styleSheet xmlns="{MAIN}">
   <fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>
   <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
   <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
   <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
   <cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>
   <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
  </styleSheet>''',
  'xl/worksheets/sheet1.xml': ET.tostring(sheet, encoding='utf-8', xml_declaration=True),
 }
 output = io.BytesIO()
 with zipfile.ZipFile(output, 'w', compression=zipfile.ZIP_DEFLATED) as archive:
  for name, content in parts.items(): archive.writestr(name, content)
 return output.getvalue()


def _xml(archive, name, root_tag):
 raw = archive.read(name)
 # No DTDs or entity declarations, including UTF-16/32 representations.
 declarations = raw.replace(b'\x00', b'').upper()
 if b'<!DOCTYPE' in declarations or b'<!ENTITY' in declarations:
  raise ValueError('XLSX XML 不允许 DTD 或实体声明')
 root = ET.fromstring(raw)
 if root.tag != root_tag: raise ValueError('XLSX 工作簿结构无效')
 return root


def _relationships(archive, name, base):
 root = _xml(archive, name, '{'+RELS+'}Relationships')
 result = {}
 for item in root:
  rid = item.get('Id'); target = item.get('Target', '')
  if not rid or rid in result: raise ValueError('XLSX 关系编号无效或重复')
  if item.get('TargetMode') == 'External':
   raise ValueError('XLSX 不允许外部链接，请使用固定模板')
  path = posixpath.normpath(posixpath.join(base, target) if not target.startswith('/') else target[1:])
  if not target or '\\' in target or path.startswith('../') or path not in archive.namelist():
   raise ValueError('XLSX 关联文件缺失或路径无效')
  result[rid] = (item.get('Type'), path)
 return result


def _text(element):
 if element is None: return ''
 # Rich text runs are supported; phonetic annotations are not cell values.
 return ''.join(node.text or '' for node in element.findall('s:t', NS) + element.findall('s:r/s:t', NS))


def _cell_value(cell, strings):
 if cell.find('s:f', NS) is not None: raise ValueError('不允许公式单元格，请填写文本值')
 kind = cell.get('t', 'n')
 if kind == 'inlineStr': return _text(cell.find('s:is', NS))
 value = cell.findtext('s:v', '', NS)
 if kind == 's':
  if not value.isdigit() or int(value) >= len(strings): raise ValueError('共享文本索引无效')
  return strings[int(value)]
 if kind not in ('n', 'str', 'd'): raise ValueError('不支持布尔或错误单元格，请填写文本值')
 return value


def _row_values(row, line, strings, width):
 values = [''] * width; previous = 0
 for cell in row.findall('s:c', NS):
  reference = cell.get('r')
  if reference:
   match = re.fullmatch(r'([A-Z]{1,3})([1-9][0-9]{0,6})', reference)
   if not match or int(match[2]) != line: raise ValueError('单元格位置与工作表行号不匹配')
   column = 0
   for char in match[1]: column = column * 26 + ord(char) - 64
  else: column = previous + 1
  if column <= previous or column > 16384: raise ValueError('单元格列位置无效或重复')
  previous = column
  value = _cell_value(cell, strings).strip()
  if column > width:
   if value: raise ValueError('列数不匹配，只允许固定模板的五列')
  else: values[column-1] = value
 return values


def parse(raw, columns):
 """Return (worksheet row number, values, skip reason), before any DB writes."""
 if not raw or len(raw) > MAX_BYTES: raise ValueError('XLSX 文件须非空且不超过 1 MB')
 try:
  with zipfile.ZipFile(io.BytesIO(raw)) as archive:
   files = archive.infolist(); names = [item.filename for item in files]
   if len(files) > 128 or len(names) != len(set(names)) or sum(item.file_size for item in files) > 8_000_000:
    raise ValueError('XLSX 文件过于复杂或解压后超过 8 MB，请使用固定模板分批导入')
   if any(item.flag_bits & 1 for item in files): raise ValueError('不支持加密 XLSX 文件')
   types = _xml(archive, '[Content_Types].xml', '{'+TYPES+'}Types')
   overrides = {item.get('PartName'): item.get('ContentType') for item in types}
   if any('macroenabled' in item.get('ContentType', '').lower() or 'vbaproject' in item.get('ContentType', '').lower() for item in types):
    raise ValueError('请使用无宏的 .xlsx 固定模板')
   root_rels = _relationships(archive, '_rels/.rels', '')
   workbooks = [path for kind, path in root_rels.values() if kind == DOC_RELS+'/officeDocument']
   if len(workbooks) != 1: raise ValueError('XLSX 必须包含一个工作簿')
   workbook_path = workbooks[0]
   if overrides.get('/'+workbook_path) != 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml':
    raise ValueError('请使用无宏的 .xlsx 固定模板')
   workbook = _xml(archive, workbook_path, '{'+MAIN+'}workbook')
   sheets = workbook.findall('s:sheets/s:sheet', NS)
   if len(sheets) != 1 or sheets[0].get('name') != SHEET_NAME or sheets[0].get('state', 'visible') != 'visible':
    raise ValueError('XLSX 须仅包含一个名为“预警导入”的可见工作表')
   base = posixpath.dirname(workbook_path)
   rels_path = posixpath.join(base, '_rels', posixpath.basename(workbook_path)+'.rels')
   relationships = _relationships(archive, rels_path, base)
   kind, sheet_path = relationships.get(sheets[0].get('{'+DOC_RELS+'}id'), (None, None))
   if kind != DOC_RELS+'/worksheet': raise ValueError('XLSX 工作表关联无效')
   if overrides.get('/'+sheet_path) != 'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml':
    raise ValueError('XLSX 工作表内容类型无效')
   # Excel can store hyperlinks in the worksheet's own relationships.
   sheet_rels = posixpath.join(posixpath.dirname(sheet_path), '_rels', posixpath.basename(sheet_path)+'.rels')
   if sheet_rels in names: _relationships(archive, sheet_rels, posixpath.dirname(sheet_path))
   strings = []
   shared = [path for kind, path in relationships.values() if kind == DOC_RELS+'/sharedStrings']
   if len(shared) > 1: raise ValueError('XLSX 共享文本表重复')
   if shared:
    strings = [_text(item) for item in _xml(archive, shared[0], '{'+MAIN+'}sst').findall('s:si', NS)]
   sheet = _xml(archive, sheet_path, '{'+MAIN+'}worksheet')
   if sheet.find('s:mergeCells', NS) is not None: raise ValueError('固定模板不允许合并单元格')
   sheet_data = sheet.find('s:sheetData', NS)
   if sheet_data is None: raise ValueError('XLSX 缺少工作表数据')
   result = []; previous = 0; header = False
   for row in sheet_data.findall('s:row', NS):
    number = row.get('r', str(previous+1))
    if not re.fullmatch(r'[1-9][0-9]{0,6}', number): raise ValueError('XLSX 工作表行号无效')
    line = int(number)
    if not previous < line <= 1048576: raise ValueError('XLSX 工作表行号重复或顺序无效')
    previous = line
    reason = ''
    try: values = _row_values(row, line, strings, len(columns))
    except ValueError as exc: values = []; reason = str(exc)
    if line == 1:
     if reason or values != columns: raise ValueError('XLSX 第一行标题须与固定模板的五列完全一致')
     header = True; continue
    if not header: raise ValueError('XLSX 缺少第一行固定模板标题')
    if not reason and not any(values): continue
    result.append((line, values, reason))
    if len(result) > MAX_ROWS: raise ValueError('单批最多 2000 行，请分批导入')
   if not header: raise ValueError('XLSX 缺少第一行固定模板标题')
   return result
 except (zipfile.BadZipFile, zlib.error, KeyError, ET.ParseError, RuntimeError, NotImplementedError, OSError, EOFError) as exc:
  raise ValueError('XLSX 文件损坏、格式不支持或缺少必要文件，请重新下载固定模板') from exc
