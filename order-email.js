const { randomUUID } = require('node:crypto');
const { createBrevo } = require('./brevo');
const { BRAND } = require('./outgoing-email-template');

async function sendOrderEmail(order, { env = process.env, send = fetch } = {}) {
  const useBrevo = env.MAIL_SEND_TRANSPORT === 'brevo';
  const configured = useBrevo
    ? env.MAIL_SEND_ENABLED === 'true' &&
      env.BREVO_FREE_SENDING_CONFIRMED === 'true' &&
      Boolean(env.BREVO_API_KEY || env.BREVO_API_KEY_B64)
    : env.RESEND_API_KEY?.startsWith('re_') && env.EMAIL_FROM?.includes('@');
  if (!configured) return { status: 'not-configured' };

  const lines = [
    `New Felicia Bakes quote request: ${order.order_number}`,
    `Status: ${order.status}`,
    '', 'Customer details',
    `Name: ${order.name}`, `Phone: ${order.phone_number || 'Not provided'}`,
    `Email: ${order.email || 'Not provided'}`, '', 'Order details',
    `Cake: ${order.cake_selected ? 'Yes' : 'No'}`,
    `Flavour: ${order.flavour || 'Not specified'}`,
    `Size: ${order.cake_size || 'Not specified'}`,
    `Design: ${order.design_type || 'Not specified'}`,
    `Cupcakes: ${order.cupcake_selected ? 'Yes' : 'No'}`,
    `Cupcake style: ${order.cupcake_topping || 'Not specified'}`,
    `Cupcake quantity: ${order.cupcake_quantity || 0}`,
    '', 'Design request and other products', order.message || 'Not provided',
    '', 'Inspiration photos can be sent separately by email or WhatsApp, quoting this order number.'
  ];
  const message = {
    to: env.ORDER_NOTIFICATION_EMAIL || 'dev@feliciabakes.co.za',
    subject: `New quote request — ${order.order_number}`,
    text: lines.join('\n'),
  };
  const replyTo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.email || '') ? order.email : undefined;
  try {
    if (useBrevo) {
      const delivery = await createBrevo(env, { send }).send({
        ...message,
        from: BRAND.replyTo,
        replyTo,
        tag: 'felicia-bakes-quote',
      });
      return { status: 'sent', id: delivery.messageId };
    }

    const response = await send('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `order-notification/${order.id || randomUUID()}`
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        ...(replyTo ? { reply_to: replyTo } : {})
      }),
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) return { status: 'failed', code: response.status };
    const data = await response.json();
    return data.id ? { status: 'sent', id: data.id } : { status: 'failed' };
  } catch {
    return { status: 'failed' };
  }
}
module.exports = { sendOrderEmail };
