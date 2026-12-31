import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';

const INDIA_DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});
const DEVANAGARI_FONT_FILE = new URL('../../node_modules/@expo-google-fonts/noto-sans-devanagari/400Regular/NotoSansDevanagari_400Regular.ttf', import.meta.url);
let devanagariFontBuffer;

async function loadDevanagariFonts() {
  if (!devanagariFontBuffer) {
    devanagariFontBuffer = readFile(fileURLToPath(DEVANAGARI_FONT_FILE))
      .catch((error) => {
        devanagariFontBuffer = undefined;
        throw error;
      });
  }
  return devanagariFontBuffer;
}

function amountInInr(paise) {
  return `INR ${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function idOf(value) {
  if (value && typeof value.toHexString === 'function') return value.toHexString();
  const id = value?._id ?? value?.id ?? value;
  return id == null ? '' : String(id);
}

function invalidReceipt(message) {
  return Object.assign(new Error(message), { status: 409 });
}

function validateReceiptRecord(order, student) {
  const orderId = idOf(order);
  if (!/^[a-f\d]{24}$/iu.test(orderId)
    || !['paid', 'partially_refunded', 'refunded'].includes(order.status)
    || !(order.paymentVerifiedAt instanceof Date) || !Number.isFinite(order.paymentVerifiedAt.getTime())
    || order.paymentProvider !== 'razorpay'
    || typeof order.providerPaymentId !== 'string' || !/^pay_[A-Za-z0-9_-]{3,190}$/u.test(order.providerPaymentId)
    || typeof order.providerOrderId !== 'string' || !/^order_[A-Za-z0-9_-]{3,190}$/u.test(order.providerOrderId)) {
    throw invalidReceipt('This order does not have a verified Razorpay capture receipt.');
  }
  if (typeof student?.name !== 'string' || !student.name.trim() || student.name.length > 80
    || typeof student?.email !== 'string' || !student.email.trim() || student.email.length > 254) {
    throw invalidReceipt('Student receipt details are unavailable.');
  }
  if (!Number.isSafeInteger(order.amountPaise) || order.amountPaise < 0
    || !Number.isSafeInteger(order.totalRefundedPaise ?? 0)
    || (order.totalRefundedPaise ?? 0) < 0 || (order.totalRefundedPaise ?? 0) > order.amountPaise
    || !Array.isArray(order.items) || order.items.length < 1 || order.items.length > 30) {
    throw invalidReceipt('The order totals are not valid for a payment receipt.');
  }

  let itemTotal = 0;
  for (const item of order.items) {
    if (typeof item.titleSnapshot !== 'string' || !item.titleSnapshot.trim() || item.titleSnapshot.length > 200
      || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 100
      || !Number.isSafeInteger(item.unitPricePaise) || item.unitPricePaise < 0) {
      throw invalidReceipt('The order item details are not valid for a payment receipt.');
    }
    itemTotal += item.quantity * item.unitPricePaise;
  }
  if (!Number.isSafeInteger(itemTotal) || itemTotal !== order.amountPaise) {
    throw invalidReceipt('The order item total does not match the captured amount.');
  }

  return {
    orderId,
    receiptNumber: `MNX-PR-${orderId.toUpperCase()}`,
    paymentDate: `${INDIA_DATE_FORMATTER.format(order.paymentVerifiedAt)} IST`,
    studentName: student.name.trim(),
    studentEmail: student.email.trim(),
    items: order.items.map((item) => ({
      title: item.titleSnapshot.trim(),
      quantity: item.quantity,
      unitPricePaise: item.unitPricePaise,
      totalPaise: item.unitPricePaise * item.quantity,
    })),
    amountPaise: order.amountPaise,
    refundedPaise: order.totalRefundedPaise ?? 0,
    retainedPaise: order.amountPaise - (order.totalRefundedPaise ?? 0),
    providerPaymentId: order.providerPaymentId,
    providerOrderId: order.providerOrderId,
  };
}

function drawLabelValue(document, label, value, x, y, width) {
  document.font('Helvetica-Bold').fontSize(9).fillColor('#506070').text(label, x, y, { width });
  document.font('Helvetica').fontSize(10).fillColor('#172b45').text(value, x, y + 14, { width });
}

function drawStudentName(document, name, x, y, width) {
  const fontName = receiptFontForText(name);
  document.font(fontName).fontSize(10);
  const height = document.heightOfString(name, { width });
  document.text(name, x, y, { width });
  document.font('Helvetica');
  return height;
}

function receiptFontForText(value) {
  return /[\u0900-\u097f]/u.test(value) ? 'ReceiptNotoSansDevanagari' : 'Helvetica';
}

function addPageHeading(document, receiptNumber, continued = false) {
  document.fillColor('#0f665d').font('Helvetica-Bold').fontSize(17).text('MEDNEXORA');
  document.fillColor('#51616f').font('Helvetica').fontSize(9).text('Digital learning resources');
  document.moveDown(1.1);
  document.fillColor('#172b45').font('Helvetica-Bold').fontSize(18)
    .text(continued ? 'PAYMENT RECEIPT · CONTINUED' : 'PAYMENT RECEIPT');
  document.fillColor('#506070').font('Helvetica').fontSize(9).text(`Receipt number: ${receiptNumber}`);
  document.moveDown(1.25);
}

function ensurePageSpace(document, minimumHeight, receiptNumber) {
  if (document.y + minimumHeight <= document.page.height - document.page.margins.bottom) return;
  document.addPage();
  addPageHeading(document, receiptNumber, true);
}

export async function createPaymentReceiptPdf(order, student) {
  const receipt = validateReceiptRecord(order, student);
  const devanagariFonts = await loadDevanagariFonts();
  return new Promise((resolve, reject) => {
    const document = new PDFDocument({
      size: 'A4',
      margins: { top: 42, bottom: 42, left: 46, right: 46 },
      compress: false,
      info: { Title: `MEDNEXORA payment receipt ${receipt.receiptNumber}`, Author: 'MEDNEXORA' },
    });
    const chunks = [];
    document.registerFont('ReceiptNotoSansDevanagari', devanagariFonts);
    document.on('data', (chunk) => chunks.push(chunk));
    document.on('error', reject);
    document.on('end', () => resolve(Buffer.concat(chunks)));

    addPageHeading(document, receipt.receiptNumber);
    const left = document.page.margins.left;
    const rightColumn = 315;
    const referenceY = document.y;
    drawLabelValue(document, 'PAYMENT VERIFIED / RECEIPT DATE (IST)', receipt.paymentDate, left, referenceY, 240);
    drawLabelValue(document, 'ORDER REFERENCE', receipt.orderId.toUpperCase(), rightColumn, referenceY, 230);
    document.moveDown(3.3);

    document.font('Helvetica-Bold').fontSize(10).fillColor('#0f665d').text('STUDENT', left, document.y);
    document.moveDown(0.5);
    const studentNameY = document.y;
    document.fillColor('#172b45');
    const studentNameHeight = drawStudentName(document, receipt.studentName, left, studentNameY, document.page.width - left - document.page.margins.right);
    document.y = studentNameY + Math.max(15, studentNameHeight);
    document.fillColor('#506070').fontSize(9).text(receipt.studentEmail, left);
    document.moveDown(1.35);

    document.font('Helvetica-Bold').fontSize(10).fillColor('#0f665d').text('PURCHASED RESOURCES', left, document.y);
    document.moveDown(0.65);
    const tableTop = document.y;
    document.rect(left, tableTop, document.page.width - left - document.page.margins.right, 25).fill('#eef5f2');
    document.fillColor('#172b45').font('Helvetica-Bold').fontSize(8)
      .text('RESOURCE', left + 8, tableTop + 8, { width: 270 })
      .text('QTY', left + 282, tableTop + 8, { width: 38, align: 'right' })
      .text('UNIT AMOUNT', left + 330, tableTop + 8, { width: 84, align: 'right' })
      .text('AMOUNT', left + 424, tableTop + 8, { width: 78, align: 'right' });
    document.y = tableTop + 31;

    for (const item of receipt.items) {
      const titleFont = receiptFontForText(item.title);
      const titleHeight = Math.max(20, document.font(titleFont).fontSize(10).heightOfString(item.title, { width: 260 }));
      const rowHeight = Math.max(34, titleHeight + 12);
      ensurePageSpace(document, rowHeight + 8, receipt.receiptNumber);
      const rowTop = document.y;
      document.font(titleFont).fontSize(10).fillColor('#172b45').text(item.title, left + 8, rowTop, { width: 260 });
      document.fontSize(9).text(String(item.quantity), left + 282, rowTop, { width: 38, align: 'right' });
      document.text(amountInInr(item.unitPricePaise), left + 330, rowTop, { width: 84, align: 'right' });
      document.text(amountInInr(item.totalPaise), left + 424, rowTop, { width: 78, align: 'right' });
      document.moveTo(left, rowTop + rowHeight).lineTo(document.page.width - document.page.margins.right, rowTop + rowHeight)
        .strokeColor('#e5ebe9').lineWidth(0.7).stroke();
      document.y = rowTop + rowHeight + 5;
    }

    ensurePageSpace(document, 142, receipt.receiptNumber);
    document.moveDown(0.55);
    const totalsX = document.page.width - document.page.margins.right - 190;
    const totalRows = [
      ['Order total', amountInInr(receipt.amountPaise)],
      ['Processed refunds', amountInInr(receipt.refundedPaise)],
      ['Net retained', amountInInr(receipt.retainedPaise)],
    ];
    for (const [label, amount] of totalRows) {
      document.font(label === 'Net retained' ? 'Helvetica-Bold' : 'Helvetica').fontSize(10).fillColor('#172b45')
        .text(label, totalsX, document.y, { width: 105 });
      document.text(amount, totalsX + 108, document.y, { width: 82, align: 'right' });
      document.moveDown(1.35);
    }

    document.moveDown(0.45);
    const detailsY = document.y;
    document.font('Helvetica-Bold').fontSize(9).fillColor('#506070').text('RAZORPAY PAYMENT ID', left, detailsY);
    document.font('Helvetica').fontSize(9).fillColor('#172b45').text(receipt.providerPaymentId, left, detailsY + 13);
    document.font('Helvetica-Bold').fontSize(9).fillColor('#506070').text('RAZORPAY ORDER ID', 315, detailsY);
    document.font('Helvetica').fontSize(9).fillColor('#172b45').text(receipt.providerOrderId, 315, detailsY + 13);
    document.moveDown(2.9);
    document.font('Helvetica').fontSize(9).fillColor('#506070')
      .text('For payment questions, contact contact@mednexora.site.', left, document.y, {
        width: document.page.width - left - document.page.margins.right,
      });
    document.end();
  });
}
