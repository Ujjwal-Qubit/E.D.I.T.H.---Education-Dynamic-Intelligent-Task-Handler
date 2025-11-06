import os
import pytesseract
from PIL import Image
import pdfplumber
from pdf2image import convert_from_path
import docx
from pptx import Presentation

def extract_text_from_image(image_path):
    try:
        img = Image.open(image_path)
        return pytesseract.image_to_string(img)
    except Exception as e:
        print(f"[ERROR] Image extraction failed: {e}")
        return ""

def extract_text_from_pdf(pdf_path):
    if not os.path.exists(pdf_path):
        print(f"[ERROR] File not found: {pdf_path}")
        return ""
    try:
        with pdfplumber.open(pdf_path) as pdf:
            all_text = ''.join(page.extract_text() or '' for page in pdf.pages)
        if all_text.strip():
            return all_text
    except Exception as e:
        print(f"[ERROR] PDF extraction error: {e}")
    try:
        pages = convert_from_path(pdf_path)
        ocr_text = ''.join(pytesseract.image_to_string(img) for img in pages)
        return ocr_text
    except Exception as e:
        print(f"[ERROR] PDF OCR failed: {e}")
        return ""

def extract_text_from_docx(docx_path):
    try:
        doc = docx.Document(docx_path)
        return "\n".join(para.text for para in doc.paragraphs)
    except Exception as e:
        print(f"[ERROR] DOCX extraction failed: {e}")
        return ""

def extract_text_from_pptx(pptx_path):
    try:
        prs = Presentation(pptx_path)
        return '\n'.join(shape.text for slide in prs.slides for shape in slide.shapes if hasattr(shape, "text"))
    except Exception as e:
        print(f"[ERROR] PPTX extraction failed: {e}")
        return ""

def extract_text_from_txt(txt_path):
    try:
        with open(txt_path, 'r', encoding='utf-8') as f:
            return f.read()
    except Exception as e:
        print(f"[ERROR] TXT extraction failed: {e}")
        return ""

def extract_text_from_file(file_path):
    if not os.path.exists(file_path):
        print(f"[ERROR] File not found: {file_path}")
        return ""
    ext = os.path.splitext(file_path)[1].lower()
    try:
        if ext in ['.jpg', '.jpeg', '.png']:
            return extract_text_from_image(file_path)
        elif ext == '.pdf':
            return extract_text_from_pdf(file_path)
        elif ext == '.docx':
            return extract_text_from_docx(file_path)
        elif ext == '.pptx':
            return extract_text_from_pptx(file_path)
        elif ext == '.txt':
            return extract_text_from_txt(file_path)
        elif ext == '.csv' or ext == '.ics':
            # Read raw content; CSV/ICS will be parsed elsewhere if needed
            try:
                with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                    return f.read()
            except Exception:
                return ""
        else:
            print(f"[ERROR] Unsupported file type: {ext}")
            return ""
    except Exception as e:
        print(f"[ERROR] Extraction failed: {e}")
        return ""


if __name__ == "__main__":
    file_path = "Corrosion chemistry.pdf"
    text = extract_text_from_file(file_path)
    print(text)