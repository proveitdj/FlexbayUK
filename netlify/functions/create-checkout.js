const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  try {
    const { dealId, siteName, totalPence, vatPence, lenderStripeAccountId } = JSON.parse(event.body);

    // 17% FlexBay UK platform fee (calculated on the Ex-VAT subtotal)
    const exVatPence = totalPence - (vatPence || 0);
    const platformFeePence = Math.round(exVatPence * 0.17);

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'gbp',
            product_data: {
              name: `FlexBay UK Booking: ${siteName} (${dealId})`,
            },
            unit_amount: totalPence,
          },
          quantity: 1,
        },
      ],
      payment_intent_data: {
        application_fee_amount: platformFeePence,
        transfer_data: {
          destination: lenderStripeAccountId, // Lender's acct_... ID
        },
      },
      success_url: `https://flexbayuk.co.uk/?paid=${dealId}`,
      cancel_url: `https://flexbayuk.co.uk/?cancelled=${dealId}`,
    });

    return {
      statusCode: 200,
      body: JSON.stringify({ url: session.url }),
    };
  } catch (err) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
