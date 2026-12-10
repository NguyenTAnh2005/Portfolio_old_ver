# 🎯 Note về xử lý unmounted components (bản đã sửa lỗi)

> Khi component được render, `useEffect` chạy và bắt đầu gọi API. Việc gọi API này mất thời gian (vài trăm ms, có khi vài giây). Trong lúc đang đợi kết quả trả về, nếu người dùng bấm chuyển sang trang khác (route khác) — thì component đã bị **unmount** (React gỡ nó khỏi màn hình, xoá luôn).
>
> Nhưng cái Promise fetch API vẫn đang chạy nền, nó không tự biết là component đã bị gỡ. Khi fetch xong, code vẫn cố gọi:
>
> ```js
> setData(response); // hoặc setError(err)
> ```
>
> Mà `setData` này là để cập nhật state của 1 component **không còn tồn tại nữa**. React sẽ in ra warning kiểu:
>
> ```bash
> "Can't perform a React state update on an unmounted component"
> ```
>
> Nó không làm crash app, nhưng là dấu hiệu của memory leak nhỏ (giữ tham chiếu tới component đã chết) và là code không "sạch".

### Ví dụ cụ thể để dễ hình dung:

1. User vào trang `/about` → `AboutMe` mount → `useEffect` chạy → gọi API, đang đợi.
2. API chậm (giả sử 3 giây).
3. Sau 1 giây, user bấm sang trang `/contact` → React unmount `AboutMe`.
4. Sau 3 giây, API trả kết quả về → code chạy `setData(response)` → nhưng component đã bị unmount → warning.

---

## ⚠️ Lỗi: đặt `if (isMounted)` SAI VỊ TRÍ

```jsx
// ❌ SAI — check isMounted TRƯỚC await
const fetchData = async () => {
  try {
    setLoading(true);
    if (isMounted) {
      const response = await infoService.getInfo(1);
      setData(response); // vẫn chạy dù component đã unmount!
    }
  } catch (err) {
    if (isMounted) setError(err.message);
  } finally {
    if (isMounted) setLoading(false);
  }
};
```

**Tại sao sai?** Trong JavaScript, `if (isMounted) { ... }` chỉ được đánh giá **một lần**, ngay khi code chạy tới đó — lúc này `isMounted` chắc chắn còn `true` vì effect vừa mới chạy. Sau khi đã "vào" được bên trong khối `if`, code gặp `await` và dừng lại. Khi Promise resolve, JS **quay lại đúng chỗ đang dừng bên trong khối `if` đó** và chạy tiếp — nó **không đánh giá lại `if` lần nữa**. Vậy nên dù `isMounted` đã bị đặt về `false` trong lúc chờ, `setData(response)` vẫn cứ chạy.

→ Cái `if (isMounted)` đặt trước `await` gần như vô dụng đối với đúng cái tình huống mà nó được sinh ra để giải quyết.

---

## ✅ Cách sửa đúng: check NGAY SAU await, TRƯỚC setState

```jsx
useEffect(() => {
  let isMounted = true; // cờ báo "component còn sống"

  const fetchData = async () => {
    try {
      setLoading(true);
      const response = await infoService.getInfo(1);

      if (!isMounted) return; // ✅ check NGAY SAU khi có kết quả
      setData(response); //    rồi mới setState
    } catch (err) {
      if (!isMounted) return;
      setError(err.message);
    } finally {
      if (isMounted) setLoading(false);
    }
  };

  fetchData();

  // cleanup function - React tự động gọi khi component unmount
  return () => {
    isMounted = false;
  };
}, []);
```

**Nguyên tắc chung**: mỗi lần có `await`, hãy đặt check `isMounted` **ngay sau** await đó, **ngay trước** lần `setState` kế tiếp — không đặt ở đầu hàm hay bọc quanh cả khối await.

Nếu hàm có nhiều `await` liên tiếp (ví dụ vừa gọi refresh token vừa gọi lấy thông tin user), phải check lại sau **mỗi** await:

```jsx
const tokenResponse = await authService.refreshToken();
if (!isMounted) return;
setAccessToken(tokenResponse.access_token);

const adminResponse = await authService.getMe();
if (!isMounted) return;
setAdminInfo(adminResponse.data);
```

Còn `AbortController` là cách "xịn" hơn — nó thực sự **huỷ request HTTP đang bay** (tiết kiệm băng thông, server cũng ngừng xử lý), thay vì chỉ chặn không cho `setState` chạy. Nhưng nó phức tạp hơn một chút, nên với dự án nhỏ hiện tại, cách `isMounted` (đặt đúng vị trí như trên) là đủ dùng và dễ hiểu.

---

## 🎯 Cái gì khiến component unmount?

**Unmount không phải là "bấm gì đó" — mà là "React quyết định không render component này nữa"**

React chỉ unmount một component khi nó **biến mất khỏi cây component (component tree)** mà React đang render ra. Chỉ xảy ra trong 3 trường hợp:

1. **Component cha ngừng render nó** — ví dụ conditional rendering: `{showAbout && <AboutMe />}`, khi `showAbout` chuyển từ `true` sang `false`.
2. **Route thay đổi** (nếu dùng React Router) — khi URL không còn match với route chứa `AboutMe` nữa, router sẽ gỡ nó ra và render component khác vào.
3. **`key` thay đổi** — React coi đó là một instance hoàn toàn mới, unmount cái cũ và mount cái mới.

Ngoài 3 trường hợp này ra, **không có hành động nào khác khiến component unmount** — kể cả click, gõ phím, resize, scroll... Bản thân sự kiện click không unmount gì cả; nó chỉ unmount nếu logic xử lý sự kiện đó _dẫn đến_ một trong 3 trường hợp trên (ví dụ: `onClick` gọi `navigate('/contact')` → route đổi → unmount).

### Ví dụ khác:

- **Bấm vào thanh tìm kiếm** (nếu nằm trong `AboutMe`, hoặc ở component khác không ảnh hưởng đến việc `AboutMe` có được render hay không) → **không unmount**.
- **Bấm lung tung trong div khi đang loading** → **không unmount**, miễn là những cú click đó không kích hoạt điều hướng trang hoặc thay đổi state ở component cha làm nó ngừng render `AboutMe`.
- **Chuyển route** (`/about` → `/contact`) → rơi vào trường hợp 2 ở trên.

Nói cách khác: unmount là kết quả của _thay đổi trong cây render_, không phải kết quả trực tiếp của thao tác chuột/bàn phím.

## `return () => { isMounted = false; }` "biết" khi nào để chạy như thế nào?

Đây là cơ chế của React, không phải magic tự dò tìm hành động người dùng:

- Mỗi lần `useEffect` chạy, React "nhớ" hàm cleanup mà bạn return ra.
- Ngay **trước khi** React thực sự gỡ component đó khỏi DOM (do 1 trong 3 lý do ở trên), React tự động gọi hàm cleanup đó.
- `isMounted` chỉ là 1 biến local sống trong **closure** của lần chạy effect đó. Khi cleanup chạy, nó set `isMounted = false`, và vì `fetchData` bên trong cũng tham chiếu tới đúng biến này (qua closure), nên **nếu code check lại `isMounted` sau khi Promise resolve**, nó sẽ thấy giá trị `false` và dừng lại đúng lúc.

> **Tóm gọn:**
>
> - Unmount = component biến mất khỏi cây render (do cha ngừng render, đổi route, hoặc đổi key).
> - `isMounted` là 1 cờ trong closure, được React tự "bật/tắt" đúng lúc unmount xảy ra.
> - **Điểm mấu chốt hay bị hiểu sai**: phải check cờ này **sau mỗi `await`, ngay trước mỗi `setState`** — check trước `await` thì coi như không có tác dụng bảo vệ.
