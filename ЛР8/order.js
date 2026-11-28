document.addEventListener('DOMContentLoaded', async () => {
    const CART_KEY = 'lunchexpress_cart';
    const ORDERS_KEY = 'lunchexpress_orders';
    const categories = ['soup', 'main', 'salad', 'drink', 'dessert'];

    const selectedDish = {
        soup: null,
        main: null,
        salad: null,
        drink: null,
        dessert: null
    };

    const cartItems = document.getElementById('cart-items');
    const emptyMessage = document.getElementById('empty-cart-message');
    const orderForm = document.getElementById('checkout-form');
    const totalPrice = document.getElementById('checkout-total');
    const submitButton = document.getElementById('submit-order');
    const deliveryTimeInput = document.getElementById('delivery_time');
    const timeRadios = document.querySelectorAll('input[name="delivery_type"]');

    function readCartIds() {
        try {
            const value = JSON.parse(localStorage.getItem(CART_KEY) || '[]');

            return Array.isArray(value)
                ? value.filter(id => typeof id === 'string')
                : [];
        } catch (error) {
            console.error('Не удалось прочитать корзину:', error);
            return [];
        }
    }

    function saveCartIds() {
        const ids = categories
            .map(category => selectedDish[category]?.keyword)
            .filter(Boolean);

        localStorage.setItem(CART_KEY, JSON.stringify(ids));
    }

    function restoreCart() {
        const ids = readCartIds();

        ids.forEach(id => {
            const dish = dishes.find(item => item.keyword === id);

            if (dish && categories.includes(dish.category)) {
                selectedDish[dish.category] = dish;
            }
        });
    }

    function getTotal() {
        return categories.reduce((sum, category) => {
            return sum + (selectedDish[category]?.price || 0);
        }, 0);
    }

    function hasValidCombo() {
        const soup = Boolean(selectedDish.soup);
        const main = Boolean(selectedDish.main);
        const salad = Boolean(selectedDish.salad);
        const drink = Boolean(selectedDish.drink);

        return drink && (
            (soup && main && salad) ||
            (soup && main) ||
            (soup && salad) ||
            (main && salad) ||
            main
        );
    }

    function renderSummary() {
        categories.forEach(category => {
            const valueElement = document.querySelector(
                `[data-summary="${category}"]`
            );

            const dish = selectedDish[category];

            if (!valueElement) return;

            if (dish) {
                valueElement.textContent =
                    `${dish.name} — ${dish.price} ₽`;
            } else {
                valueElement.textContent =
                    category === 'main' ? 'Не выбрано' : 'Не выбран';
            }
        });

        totalPrice.textContent = `${getTotal()} ₽`;
    }

    function renderCart() {
        cartItems.innerHTML = '';

        const chosen = categories
            .map(category => selectedDish[category])
            .filter(Boolean);

        emptyMessage.hidden = chosen.length > 0;
        cartItems.hidden = chosen.length === 0;

        chosen.forEach(dish => {
            const card = document.createElement('article');

            card.className = 'dish-card checkout-dish-card';

            card.innerHTML = `
                <img src="${dish.image}" alt="${dish.name}" loading="lazy">
                <p class="price">${dish.price} ₽</p>
                <p class="name">${dish.name}</p>
                <p class="weight">${dish.count}</p>
                <button type="button" class="remove-dish-btn" data-remove="${dish.keyword}">
                    Удалить
                </button>
            `;

            cartItems.appendChild(card);
        });

        renderSummary();
        submitButton.disabled = chosen.length === 0;
    }

    function removeDish(keyword) {
        const dish = dishes.find(item => item.keyword === keyword);

        if (!dish) return;

        selectedDish[dish.category] = null;

        saveCartIds();
        renderCart();
    }

    cartItems.addEventListener('click', event => {
        const button = event.target.closest('button[data-remove]');

        if (button) {
            removeDish(button.dataset.remove);
        }
    });

    function updateDeliveryTimeState() {
        const selectedType = document.querySelector(
            'input[name="delivery_type"]:checked'
        )?.value;

        const isScheduled = selectedType === 'by_time';

        deliveryTimeInput.disabled = !isScheduled;
        deliveryTimeInput.required = isScheduled;

        if (!isScheduled) {
            deliveryTimeInput.value = '';
        }
    }

    timeRadios.forEach(radio => {
        radio.addEventListener('change', updateDeliveryTimeState);
    });

    function validateDeliveryTime() {
        const type = document.querySelector(
            'input[name="delivery_type"]:checked'
        )?.value;

        if (type !== 'by_time') return true;

        const value = deliveryTimeInput.value;

        if (!value) {
            alert('Укажите время доставки.');
            return false;
        }

        const [hours, minutes] = value.split(':').map(Number);

        if (
            hours < 7 ||
            hours > 23 ||
            minutes % 5 !== 0 ||
            (hours === 23 && minutes > 0)
        ) {
            alert('Время доставки должно быть с 07:00 до 23:00 с шагом 5 минут.');
            return false;
        }

        const now = new Date();
        const requested = new Date();

        requested.setHours(hours, minutes, 0, 0);

        if (requested < now) {
            alert('Время доставки не должно быть раньше текущего времени.');
            return false;
        }

        return true;
    }

    orderForm.addEventListener('submit', event => {
        event.preventDefault();

        if (!hasValidCombo()) {
            alert('Состав заказа не соответствует доступным комбо. Проверьте выбранные блюда и напиток.');
            return;
        }

        if (!validateDeliveryTime()) return;

        const formData = new FormData(orderForm);

        const orderRecord = {
            local_order_id: `LOCAL-${Date.now()}`,
            created_at: new Date().toISOString(),
            dish_ids: readCartIds(),
            total: getTotal(),
            full_name: formData.get('full_name').trim(),
            email: formData.get('email').trim(),
            phone: formData.get('phone').trim(),
            delivery_address: formData.get('delivery_address').trim(),
            subscribe: formData.get('subscribe') === '1',
            delivery_type: formData.get('delivery_type'),
            delivery_time: formData.get('delivery_time') || null,
            comment: formData.get('comment').trim()
        };

        try {
            const savedOrders = JSON.parse(
                localStorage.getItem(ORDERS_KEY) || '[]'
            );

            if (!Array.isArray(savedOrders)) {
                throw new Error('Некорректная история заказов');
            }

            savedOrders.push(orderRecord);

            localStorage.setItem(
                ORDERS_KEY,
                JSON.stringify(savedOrders)
            );

            localStorage.removeItem(CART_KEY);

            categories.forEach(category => {
                selectedDish[category] = null;
            });

            orderForm.reset();
            updateDeliveryTimeState();
            renderCart();

            alert(
                `Заказ ${orderRecord.local_order_id} оформлен и сохранён в этом браузере.\n\nЭто локальная демонстрация: заказ не отправлялся на сервер Московского Политеха.`
            );
        } catch (error) {
            console.error('Не удалось сохранить заказ:', error);

            alert(
                'Не удалось сохранить заказ в браузере. Корзина не очищена. Проверьте, включено ли хранилище браузера.'
            );
        }
    });

    try {
        await loadDishes();
        restoreCart();
        renderCart();
        updateDeliveryTimeState();
    } catch (error) {
        cartItems.textContent =
            'Не удалось загрузить данные о блюдах. Обновите страницу позже.';

        submitButton.disabled = true;
    }
});