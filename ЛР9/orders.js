
document.addEventListener('DOMContentLoaded', async () => {
    const ORDERS_KEY = 'lunchexpress_orders';
    const categories = ['soup', 'main', 'salad', 'drink', 'dessert'];

    const categoryNames = {
        soup: 'Суп',
        main: 'Главное блюдо',
        salad: 'Салат или стартер',
        drink: 'Напиток',
        dessert: 'Десерт'
    };

    const list = document.getElementById('orders-list');
    const empty = document.getElementById('orders-empty');
    const detailsModal = document.getElementById('details-modal');
    const editModal = document.getElementById('edit-modal');
    const deleteModal = document.getElementById('delete-modal');
    const detailsContent = document.getElementById('details-content');
    const editForm = document.getElementById('edit-order-form');
    const editTime = document.getElementById('edit-delivery-time');

    let orders = [];
    let activeId = null;

    function readOrders() {
        try {
            const value = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]');
            return Array.isArray(value) ? value : [];
        } catch (error) {
            console.error('Ошибка чтения заказов:', error);
            return [];
        }
    }

    function saveOrders() {
        localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
    }

    function orderId(order) {
        return String(order.local_order_id || order.id || '');
    }

    function dishMap(order) {
        const result = {
            soup: null,
            main: null,
            salad: null,
            drink: null,
            dessert: null
        };

        if (Array.isArray(order.dish_ids)) {
            order.dish_ids.forEach(id => {
                const dish = dishes.find(item => item.keyword === id);

                if (dish) {
                    result[dish.category] = dish.keyword;
                }
            });
        } else if (order.dish_ids && typeof order.dish_ids === 'object') {
            categories.forEach(category => {
                result[category] = order.dish_ids[category] || null;
            });
        }

        return result;
    }

    function orderDishes(order) {
        const ids = dishMap(order);

        return categories
            .map(category => {
                return dishes.find(item => item.keyword === ids[category]);
            })
            .filter(Boolean);
    }

    function orderTotal(order) {
        const total = Number(order.total);

        return Number.isFinite(total)
            ? total
            : orderDishes(order).reduce((sum, dish) => {
                return sum + Number(dish.price || 0);
            }, 0);
    }

    function formatDate(value) {
        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return 'Дата не указана';
        }

        return new Intl.DateTimeFormat('ru-RU', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }).format(date);
    }

    function deliveryText(order) {
        if (order.delivery_type === 'by_time') {
            return `К определённому времени: ${order.delivery_time || 'не указано'}`;
        }

        return 'Как можно скорее (с 7:00 до 23:00)';
    }

    function isOrderDelivered(order) {
        const now = new Date();
        const orderDate = new Date(order.created_at);

        if (Number.isNaN(orderDate.getTime())) {
            return false;
        }

        const deliveryDate = new Date(orderDate);

        if (order.delivery_type === 'by_time' && order.delivery_time) {
            const [hours, minutes] = order.delivery_time.split(':').map(Number);

            deliveryDate.setHours(hours, minutes, 0, 0);
        } else {
            deliveryDate.setHours(23, 0, 0, 0);
        }

        return now >= deliveryDate;
    }

    function element(tag, className, text) {
        const node = document.createElement(tag);

        if (className) {
            node.className = className;
        }

        node.textContent = text;

        return node;
    }

    function makeButton(text, className, action, id) {
        const button = element('button', `history-btn ${className}`, text);

        button.type = 'button';
        button.dataset.action = action;
        button.dataset.id = id;

        return button;
    }

    function renderOrders() {
        list.innerHTML = '';

        orders.sort((a, b) => {
            return new Date(b.created_at || 0) - new Date(a.created_at || 0);
        });

        empty.hidden = orders.length > 0;

        orders.forEach((order, index) => {
            const id = orderId(order);
            const card = element('article', 'history-order-card', '');
            const heading = element('div', 'history-order-heading', '');

            heading.append(
                element('h3', '', `Заказ №${index + 1}`),
                element('time', 'history-order-date', formatDate(order.created_at))
            );

            const info = element('div', 'history-order-info', '');
            const names = orderDishes(order).map(dish => dish.name);

            info.append(
                element(
                    'p',
                    '',
                    `Состав: ${names.length ? names.join(', ') : 'Нет данных о блюдах'}`
                ),
                element('p', '', `Стоимость: ${orderTotal(order)} ₽`),
                element('p', '', `Время доставки: ${deliveryText(order)}`)
            );

            const actions = element('div', 'history-order-actions', '');

            actions.append(
                makeButton('Подробнее', 'details-btn', 'details', id)
            );

            if (!isOrderDelivered(order)) {
                actions.append(
                    makeButton('Редактирование', 'edit-btn', 'edit', id)
                );
            }

            actions.append(
                makeButton('Удаление', 'delete-btn', 'delete', id)
            );

            card.append(heading, info, actions);
            list.appendChild(card);
        });
    }

    function findOrder(id) {
        return orders.find(order => orderId(order) === String(id));
    }

    function showModal(modal) {
        modal.hidden = false;
        document.body.classList.add('modal-open');
    }

    function closeModal(modal) {
        modal.hidden = true;

        if (
            detailsModal.hidden &&
            editModal.hidden &&
            deleteModal.hidden
        ) {
            document.body.classList.remove('modal-open');
        }
    }

    function infoRow(parent, label, value) {
        const row = element('div', 'details-row', '');

        row.append(
            element('strong', '', label),
            element('span', '', value || 'Не указано')
        );

        parent.appendChild(row);
    }

    function showDetails(id) {
        const order = findOrder(id);

        if (!order) return;

        detailsContent.innerHTML = '';

        const info = element('div', 'details-grid', '');

        infoRow(info, 'Номер заказа:', orderId(order));
        infoRow(info, 'Дата оформления:', formatDate(order.created_at));
        infoRow(info, 'ФИО:', order.full_name);
        infoRow(info, 'Email:', order.email);
        infoRow(info, 'Телефон:', order.phone);
        infoRow(info, 'Адрес доставки:', order.delivery_address);
        infoRow(info, 'Время доставки:', deliveryText(order));
        infoRow(info, 'Комментарий:', order.comment);

        const composition = element('div', 'details-composition', '');

        composition.appendChild(
            element('h3', '', 'Состав заказа')
        );

        const chosen = orderDishes(order);

        if (chosen.length > 0) {
            chosen.forEach(dish => {
                infoRow(
                    composition,
                    `${categoryNames[dish.category]}:`,
                    `${dish.name} — ${dish.price} ₽`
                );
            });
        } else {
            composition.appendChild(
                element('p', '', 'Информация о блюдах не найдена.')
            );
        }

        infoRow(composition, 'Итого:', `${orderTotal(order)} ₽`);

        detailsContent.append(info, composition);

        showModal(detailsModal);
    }

    function updateEditTime() {
        const byTime = editForm.querySelector(
            'input[name="delivery_type"]:checked'
        )?.value === 'by_time';

        editTime.disabled = !byTime;
        editTime.required = byTime;

        if (!byTime) {
            editTime.value = '';
        }
    }

    function showEdit(id) {
        const order = findOrder(id);

        if (!order) return;

        if (isOrderDelivered(order)) {
            alert('Этот заказ уже считается доставленным. Редактирование невозможно.');
            renderOrders();
            return;
        }

        activeId = id;

        editForm.elements.full_name.value = order.full_name || '';
        editForm.elements.email.value = order.email || '';
        editForm.elements.phone.value = order.phone || '';
        editForm.elements.delivery_address.value = order.delivery_address || '';
        editForm.elements.delivery_type.value = order.delivery_type || 'now';
        editForm.elements.delivery_time.value = order.delivery_time || '';
        editForm.elements.comment.value = order.comment || '';

        updateEditTime();

        showModal(editModal);
    }

    editForm.querySelectorAll('input[name="delivery_type"]').forEach(radio => {
        radio.addEventListener('change', updateEditTime);
    });

    function validEditTime() {
        if (editForm.elements.delivery_type.value !== 'by_time') {
            return true;
        }

        const value = editTime.value;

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

        const requested = new Date();

        requested.setHours(hours, minutes, 0, 0);

        if (requested < new Date()) {
            alert('Время доставки не должно быть раньше текущего времени.');
            return false;
        }

        return true;
    }

    editForm.addEventListener('submit', event => {
        event.preventDefault();

        if (!validEditTime()) return;

        const order = findOrder(activeId);

        if (!order) return;

        if (isOrderDelivered(order)) {
            closeModal(editModal);
            renderOrders();
            alert('Время доставки уже наступило. Заказ нельзя редактировать.');
            return;
        }

        const previous = { ...order };
        const formData = new FormData(editForm);

        order.full_name = String(formData.get('full_name') || '').trim();
        order.email = String(formData.get('email') || '').trim();
        order.phone = String(formData.get('phone') || '').trim();
        order.delivery_address = String(formData.get('delivery_address') || '').trim();
        order.delivery_type = formData.get('delivery_type');
        order.delivery_time = formData.get('delivery_time') || null;
        order.comment = String(formData.get('comment') || '').trim();
        order.updated_at = new Date().toISOString();

        try {
            saveOrders();

            closeModal(editModal);
            renderOrders();

            alert('Заказ успешно изменён.');
        } catch (error) {
            Object.assign(order, previous);

            console.error('Ошибка изменения заказа:', error);

            alert('Не удалось сохранить изменения. Попробуйте ещё раз.');
        }
    });

    function showDelete(id) {
        const order = findOrder(id);

        if (!order) return;

        activeId = id;

        document.getElementById('delete-message').textContent =
            `Вы действительно хотите удалить заказ ${orderId(order)}?`;

        showModal(deleteModal);
    }

    document.getElementById('confirm-delete').addEventListener('click', () => {
        const previous = [...orders];

        orders = orders.filter(
            order => orderId(order) !== String(activeId)
        );

        try {
            saveOrders();

            closeModal(deleteModal);
            renderOrders();

            alert('Заказ успешно удалён.');
        } catch (error) {
            orders = previous;

            console.error('Ошибка удаления заказа:', error);

            alert('Не удалось удалить заказ. Попробуйте ещё раз.');
        }
    });

    list.addEventListener('click', event => {
        const button = event.target.closest('button[data-action]');

        if (!button) return;

        const { action, id } = button.dataset;

        if (action === 'details') {
            showDetails(id);
        }

        if (action === 'edit') {
            showEdit(id);
        }

        if (action === 'delete') {
            showDelete(id);
        }
    });

    document.querySelectorAll('[data-close]').forEach(button => {
        button.addEventListener('click', () => {
            closeModal(
                document.getElementById(button.dataset.close)
            );
        });
    });

    [detailsModal, editModal, deleteModal].forEach(modal => {
        modal.addEventListener('click', event => {
            if (event.target === modal) {
                closeModal(modal);
            }
        });
    });

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            [detailsModal, editModal, deleteModal].forEach(modal => {
                if (!modal.hidden) {
                    closeModal(modal);
                }
            });
        }
    });

    try {
        await loadDishes();
    } catch (error) {
        console.error('Не удалось загрузить список блюд:', error);
    }

    orders = readOrders();

    renderOrders();

    setInterval(() => {
        renderOrders();
    }, 30000);
});
