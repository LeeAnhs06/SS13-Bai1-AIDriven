import {after, before, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {startServer} from './server-helper.js';

describe('Rooms bookedSlots after cancellation', () => {
  let server;
  before(async () => {
    server = await startServer();
  });
  after(async () => {
    await server.stop();
  });

  const create = (payload) =>
    server.api('/api/bookings', {method: 'POST', body: JSON.stringify(payload)});
  const cancel = (id, scope = 'single') =>
    server.api(`/api/bookings/${id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({scope}),
    });
  const roomOn = async (roomId, date) =>
    (await server.api(`/api/rooms?date=${date}`)).body.find((room) => room.id === roomId);

  it('does not list the slot of a cancelled booking as booked', async () => {
    const created = await create({
      roomId: 2,
      owner: 'Nam',
      title: 'Lịch hủy kiểm tra',
      date: '2031-03-03',
      startTime: '09:00',
      endTime: '10:00',
    });
    assert.equal(created.status, 201);
    const booking = (await server.api('/api/bookings?owner=Nam')).body.find(
      (b) => b.title === 'Lịch hủy kiểm tra' && b.date === '2031-03-03',
    );
    assert.ok(booking);

    assert.equal((await cancel(booking.id)).status, 200);

    const room = await roomOn(2, '2031-03-03');
    assert.deepEqual(room.bookedSlots, []);
  });

  it('lists a slot only once after cancelling and re-booking the same time', async () => {
    const payload = {
      roomId: 3,
      owner: 'Nam',
      title: 'Hủy rồi đặt lại',
      date: '2031-03-04',
      startTime: '14:00',
      endTime: '15:00',
    };
    assert.equal((await create(payload)).status, 201);
    const first = (await server.api('/api/bookings?owner=Nam')).body.find(
      (b) => b.title === payload.title && b.date === payload.date,
    );
    assert.ok(first);
    assert.equal((await cancel(first.id)).status, 200);
    assert.equal((await create(payload)).status, 201);

    const room = await roomOn(3, '2031-03-04');
    assert.deepEqual(room.bookedSlots, [{startTime: '14:00', endTime: '15:00'}]);
  });

  it('removes cancelled weekly occurrences from bookedSlots and keeps the remaining ones', async () => {
    const series = await create({
      roomId: 2,
      owner: 'Nam',
      title: 'Chuỗi hủy từ tuần hai',
      date: '2031-03-10',
      startTime: '09:00',
      endTime: '10:00',
      repeatWeekly: true,
      weeks: 3,
    });
    assert.equal(series.status, 201);

    const occurrences = (await server.api('/api/bookings?owner=Nam')).body.filter(
      (b) => b.seriesId === series.body.seriesId,
    );
    const second = occurrences.find((b) => b.date === '2031-03-17');
    assert.ok(second);
    assert.equal((await cancel(second.id, 'following')).status, 200);

    assert.deepEqual((await roomOn(2, '2031-03-10')).bookedSlots, [
      {startTime: '09:00', endTime: '10:00'},
    ]);
    assert.deepEqual((await roomOn(2, '2031-03-17')).bookedSlots, []);
    assert.deepEqual((await roomOn(2, '2031-03-24')).bookedSlots, []);
  });
});
