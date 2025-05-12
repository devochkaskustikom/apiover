'use strict'
const { YooCheckout } = require('@a2seven/yoo-checkout');
const User = use("App/Models/User");
const Env = use("Env");
const { v4: uuidv4 } = require('uuid');


const checkout = new YooCheckout({ shopId: Env.get("SHOP_ID"), secretKey: Env.get("SECRETKEY_YACASSA") });
class PaymentController {
    async create_payment({ request, auth }) {
        console.log('payment Start')

        const price = request.input('price');
        const product = request.input('last_payment_product');
        const description = request.input('description');
        const idempotenceKey = uuidv4();
        console.log(price, idempotenceKey, product);
        const createPayload = {
            amount: {
                value: price,
                currency: "RUB"
            },
            capture: true,
            confirmation: {
                type: "redirect",
                return_url: "https://test1.g8music.ru/account/payment"
            },
            description: description,
            // product
        }
        try {
            console.log('payment')

            const payment = await checkout.createPayment(createPayload, idempotenceKey);
            console.log(payment)
            try {
            console.log('to db');
                console.log('auth.user.id', auth.user.id);
                console.log('product', product);
                const user = await User.find(auth.user.id);
                user.last_payment_id = payment.id;
                user.last_payment_product = product;

                await user.save();
                return { error: false, payment }

            } catch (error) {
            console.log(error);

                return { error: true, msg: error }

            }
        } catch (error) {
            console.log(error);
            return { error: true, msg: error }
        }


    }
    async check_payment({ request, auth }) {
        try {
            const user = await User.find(auth.user.id);
            if (!user.last_payment_product || !user.last_payment_id) {
                return { error: false, product: false }
            }
            const paymentId = user.last_payment_id;
            try {
                const payment = await checkout.getPayment(paymentId);
                console.log(payment)
                // 
                console.log(user.tariff === user.last_payment_product);
                if (payment.status === 'succeeded' && !(user.tariff === user.last_payment_product)) {
                    user.tariff = user.last_payment_product
                    user.captured_payment_tariff = payment.captured_at;
                    console.log('Change tariff db')
                    try {
                    await user.save();
                        
                    } catch (e) {
                        console.log(e);
                    }
                }
                
                return { error: false, product: user.last_payment_product, payment }
            } catch (error) {
                return { error: true, msg: error }

            }
        } catch (error) {
            return { error: true, msg: error }

        }

    }
}

module.exports = PaymentController
