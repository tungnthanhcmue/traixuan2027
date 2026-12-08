/**
 * ============================================================================
 * HỘI TRẠI XUÂN ĐINH MÙI 2027 – KÝ TÚC XÁ TRƯỜNG ĐH SƯ PHẠM TP.HCM (HCMUE)
 * File: app.js (Logic ứng dụng & Cầu nối API Cloudflare Pages <-> Google Apps Script)
 * ============================================================================
 * HƯỚNG DẪN GẮN LINK BACKEND GOOGLE APPS SCRIPT:
 * 1. Mở dự án Google Apps Script gắn với Google Sheets -> dán toàn bộ file Code.gs mới.
 * 2. Bấm "Triển khai" (Deploy) -> " Tùy chọn triển khai mới" (New deployment) -> Loại: "Ứng dụng web" (Web app).
 * 3. Chọn Thực thi dưới dạng (Execute as): "Tôi" (Me) | Ai có quyền truy cập (Who has access): "Bất kỳ ai" (Anyone).
 * 4. Sao chép URL ứng dụng web (kết thúc bằng chữ /exec) và dán đè vào hằng số GAS_API_URL ngay bên dưới:
 */
const GAS_API_URL = 'https://script.google.com/macros/s/AKfycbznTzGA3FV2yj2DT69YUz2yPUnwpkNLEARNbRKXp-YVkp56sTy7u4FlNrAWnAnovsdUUQ/exec';

(function initCloudflareGasBridge() {
  var STORAGE_KEY_API = 'HCMUE_TX2027_GAS_API_URL';
  var isNativeGas = Boolean(
    typeof window !== 'undefined' &&
    window.google &&
    window.google.script &&
    window.google.script.run
  );
  window.__NATIVE_GAS_RUNTIME__ = isNativeGas;
  if (isNativeGas) return;

  function isValidGasExecUrl(url) {
    var s = String(url || '').trim();
    if (!s) return false;
    if (s.indexOf('DAN_LINK_WEB_APP') !== -1 || s.indexOf('YOUR_DEPLOYMENT_ID') !== -1) return false;
    return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/(exec|dev)(\?.*)?$/.test(s);
  }

  // Cho phép truyền nhanh ?gas_api=https://script.google.com/macros/s/.../exec qua URL một lần
  try {
    var params = new URLSearchParams(window.location.search || '');
    var urlParamApi = params.get('gas_api');
    if (urlParamApi && isValidGasExecUrl(urlParamApi)) {
      localStorage.setItem(STORAGE_KEY_API, urlParamApi.trim());
      params.delete('gas_api');
      var cleanSearch = params.toString();
      var cleanUrl = window.location.pathname + (cleanSearch ? '?' + cleanSearch : '') + window.location.hash;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  } catch (e) {}

  function getConfiguredGasApiUrl() {
    if (isValidGasExecUrl(GAS_API_URL)) return GAS_API_URL.trim();
    try {
      var saved = localStorage.getItem(STORAGE_KEY_API);
      if (isValidGasExecUrl(saved)) return saved.trim();
    } catch (e) {}
    return '';
  }

  function hasConfiguredExternalGasApi() {
    return Boolean(getConfiguredGasApiUrl());
  }

  function setConfiguredGasApiUrl(newUrl) {
    var trimmed = String(newUrl || '').trim();
    if (!trimmed) {
      try { localStorage.removeItem(STORAGE_KEY_API); } catch (e) {}
      return false;
    }
    if (!isValidGasExecUrl(trimmed)) return false;
    try { localStorage.setItem(STORAGE_KEY_API, trimmed); } catch (e) {}
    return true;
  }

  function promptConfigureGasApiUrl() {
    var current = getConfiguredGasApiUrl();
    var entered = window.prompt(
      'Dán đường dẫn Web App URL của Google Apps Script (kết thúc bằng /exec):\n(Mẹo: Để cố định vĩnh viễn cho mọi người dùng, hãy dán link này vào biến GAS_API_URL ở dòng 12 file app.js trên GitHub)',
      current || 'https://script.google.com/macros/s/.../exec'
    );
    if (entered === null) return;
    var trimmed = String(entered || '').trim();
    if (!trimmed) {
      setConfiguredGasApiUrl('');
      window.location.reload();
      return;
    }
    if (!isValidGasExecUrl(trimmed)) {
      window.alert('Đường dẫn không hợp lệ! Link Web App của Google Apps Script phải bắt đầu bằng https://script.google.com/macros/s/ và kết thúc bằng /exec');
      return;
    }
    setConfiguredGasApiUrl(trimmed);
    window.location.reload();
  }

  window.getConfiguredGasApiUrl = getConfiguredGasApiUrl;
  window.hasConfiguredExternalGasApi = hasConfiguredExternalGasApi;
  window.setConfiguredGasApiUrl = setConfiguredGasApiUrl;
  window.promptConfigureGasApiUrl = promptConfigureGasApiUrl;

  var KNOWN_RPC_METHODS = [
    'getGoogleSessionInfo',
    'getMailQuotaGas',
    'loginStudentByGoogleSession',
    'requestStudentOtp',
    'verifyStudentOtpAndLogin',
    'loginUser',
    'resumeSavedSessionGas',
    'loadWebAppDbForUserGas',
    'loadFullWebAppDb',
    'saveFullWebAppDb',
    'registerStudentCampGas',
    'submitCamperShirtSizeGas',
    'sendRealConfirmEmailGas',
    'sendRealOtpEmailGas',
    'sendStaffAccountEmailsGas',
    'sendShirtSizeEmailsGas',
    'sendMeetingNotificationEmailsGas',
    'upsertStudentsToMasterGas',
    'syncDataSvNowGas',
    'syncCampListFromDsdkGas',
    'syncPreRegNowGas',
    'saveReportRequestGas',
    'deleteReportRequestGas',
    'submitCampReportGas',
    'reviewCampReportGas',
    'reviewCamperPortraitsGas',
    'sendPortraitReviewEmailsGas',
    'syncPortraitFileSizesFromDriveGas'
  ];

  function invokeGasApi(action, args, successCb, failureCb, userObj) {
    var endpoint = getConfiguredGasApiUrl();
    if (!endpoint) {
      var cfgErr = new Error('Chưa cấu hình GAS_API_URL trong file app.js!');
      if (typeof failureCb === 'function') {
        setTimeout(function () { failureCb(cfgErr, userObj); }, 0);
      }
      return;
    }

    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timeoutId = controller
      ? setTimeout(function () { controller.abort(); }, 180000)
      : null;

    // Dùng Content-Type: text/plain;charset=utf-8 để trình duyệt gửi CORS Simple Request (không phát sinh OPTIONS preflight)
    fetch(endpoint, {
      method: 'POST',
      mode: 'cors',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify({
        action: action,
        args: Array.isArray(args) ? args : [],
        clientOrigin: window.location.origin || ''
      }),
      signal: controller ? controller.signal : undefined
    })
      .then(function (resp) {
        if (timeoutId) clearTimeout(timeoutId);
        if (!resp.ok) {
          throw new Error('HTTP ' + resp.status + ' khi kết nối Google Apps Script API');
        }
        return resp.text();
      })
      .then(function (rawText) {
        var parsed = null;
        try {
          parsed = rawText ? JSON.parse(rawText) : null;
        } catch (parseErr) {
          throw new Error('Phản hồi từ Apps Script không phải JSON hợp lệ. Hãy kiểm tra quyền "Anyone" (Bất kỳ ai) khi Deploy Web App!');
        }
        if (parsed && parsed.__rpcOk === false) {
          throw new Error(parsed.error || 'Lỗi xử lý tại Google Apps Script');
        }
        var resultData = (parsed && Object.prototype.hasOwnProperty.call(parsed, '__rpcOk'))
          ? parsed.data
          : parsed;
        if (typeof successCb === 'function') {
          successCb(resultData, userObj);
        }
      })
      .catch(function (err) {
        if (timeoutId) clearTimeout(timeoutId);
        var friendlyErr = (err && err.name === 'AbortError')
          ? new Error('Quá thời gian chờ phản hồi từ máy chủ (180 giây). Vui lòng kiểm tra kết nối mạng và thử lại!')
          : err;
        if (typeof failureCb === 'function') {
          failureCb(friendlyErr, userObj);
        } else {
          console.error('[GAS Bridge Error]', action, friendlyErr);
        }
      });
  }

  function createRunner(successCb, failureCb, userObj) {
    var baseRunner = {
      withSuccessHandler: function (cb) {
        return createRunner(cb, failureCb, userObj);
      },
      withFailureHandler: function (cb) {
        return createRunner(successCb, cb, userObj);
      },
      withUserObject: function (obj) {
        return createRunner(successCb, failureCb, obj);
      }
    };

    KNOWN_RPC_METHODS.forEach(function (fnName) {
      baseRunner[fnName] = function () {
        var callArgs = Array.prototype.slice.call(arguments);
        invokeGasApi(fnName, callArgs, successCb, failureCb, userObj);
      };
    });

    if (typeof Proxy !== 'undefined') {
      return new Proxy(baseRunner, {
        get: function (target, prop) {
          if (prop in target) return target[prop];
          if (typeof prop === 'string') {
            return function () {
              var callArgs = Array.prototype.slice.call(arguments);
              invokeGasApi(prop, callArgs, successCb, failureCb, userObj);
            };
          }
          return undefined;
        }
      });
    }
    return baseRunner;
  }

  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = createRunner(null, null, undefined);
})();

function _slicedToArray(arr, i) { return _arrayWithHoles(arr) || _iterableToArrayLimit(arr, i) || _unsupportedIterableToArray(arr, i) || _nonIterableRest(); }
function _nonIterableRest() { throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); }
function _iterableToArrayLimit(arr, i) { var _i = null == arr ? null : "undefined" != typeof Symbol && arr[Symbol.iterator] || arr["@@iterator"]; if (null != _i) { var _s, _e, _x, _r, _arr = [], _n = !0, _d = !1; try { if (_x = (_i = _i.call(arr)).next, 0 === i) { if (Object(_i) !== _i) return; _n = !1; } else for (; !(_n = (_s = _x.call(_i)).done) && (_arr.push(_s.value), _arr.length !== i); _n = !0); } catch (err) { _d = !0, _e = err; } finally { try { if (!_n && null != _i.return && (_r = _i.return(), Object(_r) !== _r)) return; } finally { if (_d) throw _e; } } return _arr; } }
function _arrayWithHoles(arr) { if (Array.isArray(arr)) return arr; }
function _toConsumableArray(arr) { return _arrayWithoutHoles(arr) || _iterableToArray(arr) || _unsupportedIterableToArray(arr) || _nonIterableSpread(); }
function _nonIterableSpread() { throw new TypeError("Invalid attempt to spread non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); }
function _unsupportedIterableToArray(o, minLen) { if (!o) return; if (typeof o === "string") return _arrayLikeToArray(o, minLen); var n = Object.prototype.toString.call(o).slice(8, -1); if (n === "Object" && o.constructor) n = o.constructor.name; if (n === "Map" || n === "Set") return Array.from(o); if (n === "Arguments" || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(n)) return _arrayLikeToArray(o, minLen); }
function _iterableToArray(iter) { if (typeof Symbol !== "undefined" && iter[Symbol.iterator] != null || iter["@@iterator"] != null) return Array.from(iter); }
function _arrayWithoutHoles(arr) { if (Array.isArray(arr)) return _arrayLikeToArray(arr); }
function _arrayLikeToArray(arr, len) { if (len == null || len > arr.length) len = arr.length; for (var i = 0, arr2 = new Array(len); i < len; i++) arr2[i] = arr[i]; return arr2; }
function _typeof(obj) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (obj) { return typeof obj; } : function (obj) { return obj && "function" == typeof Symbol && obj.constructor === Symbol && obj !== Symbol.prototype ? "symbol" : typeof obj; }, _typeof(obj); }
var DEFAULT_HERO_IMG_REF = 'data:image/webp;base64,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';
window.__DEFAULT_HERO_SRC__ = DEFAULT_HERO_IMG_REF;
var STORAGE_KEY = 'HCMUE_TRAIXUAN_2027_V58';
var ROLES = [{
  code: 'admin',
  name: 'Admin (Quản trị hệ thống)'
}, {
  code: 'thuong_truc_btc',
  name: 'Thường trực BTC'
}, {
  code: 'thanh_vien_btc',
  name: 'Thành viên BTC'
}, {
  code: 'ctv',
  name: 'Cộng tác viên'
}, {
  code: 'trai_truong',
  name: 'Trại trưởng'
}, {
  code: 'trai_pho',
  name: 'Trại phó'
}, {
  code: 'trai_sinh',
  name: 'Trại sinh'
}];
var PERM_KEYS = ['view_dashboard', 'edit_schedule', 'manage_camps', 'edit_own_camp', 'input_scores', 'view_budget', 'edit_budget', 'manage_tasks', 'manage_students', 'print_nd30', 'manage_users'];
var PROGRAM_VERSION = 'DU_THAO_2027_V16';
var DANH_SACH_DAN_TOC_VN = ['Kinh', 'Tày', 'Thái', 'Mường', 'Khmer', "H'Mông", 'Nùng', 'Hoa', 'Dao', 'Gia Rai', 'Ê Đê', 'Ba Na', 'Xơ Đăng', 'Sán Chay', 'Cơ Ho', 'Chăm', 'Sán Dìu', 'Hrê', 'Ra Glai', 'Mnông', 'Bru - Vân Kiều', 'Thổ', 'Khơ Mú', 'Cơ Tu', 'Giáy', 'Giẻ Triêng', 'Tà Ôi', 'Mạ', 'Co', 'Chơ Ro', 'Xinh Mun', 'Hà Nhì', 'Chu Ru', 'Lào', 'La Chí', 'La Ha', 'Phù Lá', 'La Hủ', 'Lự', 'Lô Lô', 'Chứt', 'Mảng', 'Pà Thẻn', 'Cơ Lao', 'Cống', 'Bố Y', 'Si La', 'Pu Péo', 'Rơ Măm', 'Brâu', 'Ơ Đu', 'Ngái', 'Chăm Hroi', 'Tày Tây Bắc'];
var CAMP_THEMES = [['Hoa Mai Vàng', 'Vàng', '#eab308', 'Khu A1 - Cánh trái Sân khấu'], ['Hoa Đào Thắm', 'Hồng', '#db2777', 'Khu A2 - Cánh trái Sân khấu'], ['Hoa Trạng Nguyên', 'Đỏ', '#dc2626', 'Khu A3 - Dãy nhà A'], ['Hoa Hướng Dương', 'Cam', '#ea580c', 'Khu A4 - Dãy nhà A'], ['Hoa Sen Hồng', 'Đỏ đô', '#991b1b', 'Khu A5 - Gần Quảng trường'], ['Hoa Lan Hồ Điệp', 'Tím', '#9333ea', 'Khu A6 - Gần Quảng trường'], ['Hoa Cát Tường', 'Xanh ngọc', '#0d9488', 'Khu A7 - Giáp Cổng chính'], ['Hoa Cúc Đại Đóa', 'Xanh lá', '#16a34a', 'Khu B1 - Cánh phải Sân khấu'], ['Hoa Cẩm Tú Cầu', 'Xanh dương', '#2563eb', 'Khu B2 - Cánh phải Sân khấu'], ['Hoa Đỗ Quyên', 'Chàm', '#4f46e5', 'Khu B3 - Dãy nhà B'], ['Hoa Đồng Tiền', 'Xanh biển', '#0284c7', 'Khu B4 - Dãy nhà B'], ['Hoa Thược Dược', 'Xanh rêu', '#3f6212', 'Khu B5 - Gần Bàn BGK'], ['Hoa Hồng Nhung', 'Nâu đất', '#92400e', 'Khu B6 - Gần Bàn BGK'], ['Hoa Tulip Xuân', 'Xám khói', '#475569', 'Khu B7 - Giáp Chốt An ninh'], ['Trại Cựu sinh viên', 'Đỏ son', '#b91c1c', 'Khu Giao lưu Trung tâm – Cựu sinh viên KTX']];
var CONTEST_RULES_2027 = [{
  title: '1. Thiết kế, dựng trại & trang trí (Chấm 3 đợt)',
  badge: 'Hạn nộp TK: 17g00 10/12',
  body: 'Khung chữ A có sẵn, tre tự chuẩn bị; tên trại năm 2027 là các loài hoa theo chủ đề "Mừng Xuân Đinh Mùi 2027". Bên trong lều kê bàn, cờ Tổ quốc, bình hoa và ảnh Bác Hồ ở vị trí trang trọng nhất; cờ Tổ quốc treo ngoài cổng trại. Cử 4 SV nam nhận vật dụng lúc 15g00 ngày 29/12/2026. Chấm thang 100đ qua 3 đợt: Đợt 1 (09g00–10g30 31/12), Đợt 2 (21g30–22g00 31/12 trước lửa trại), Đợt 3 (01g00–01g30 01/01 khi dọn trại).'
}, {
  title: '2. Thi Điệu nhảy Việt Nam',
  badge: '17g00 – 18g30 (31/12)',
  body: 'Thực hiện 02 điệu nhảy bắt buộc trong danh mục: Hát mãi khúc quân hành, Nhịp điệu tuổi trẻ, Nhịp điệu Tây Bắc, Chachacha. Mỗi trại cử tối thiểu 6 cặp (6 nam, 6 nữ), BTC chỉ định 4 cặp bất kỳ (4 nam, 4 nữ) thi đấu trên nhạc nền BTC. Khi BTC dừng nhạc bất ngờ, đội nhảy phải đứng yên tại chỗ để BGK chấm điểm.'
}, {
  title: '3. Trò chơi lớn (7 trạm mật thư)',
  badge: '14g00 – 16g00 (31/12)',
  body: 'Vượt hết 7 trạm thử thách, giải toàn bộ mật thư của BTC và tìm kho báu. Trại trưởng điểm danh báo BTC trước giờ thi. Trại sinh mặc đồng phục trại, mang đủ mũ, giày bata, nước uống, sổ, bút; nộp lại nhật ký hành trình ngay khi giải hết mật thư để ghi thời gian.'
}, {
  title: '4. Trình diễn Trang phục dân tộc & Hóa trang sắc xuân',
  badge: '18g30 – 21g30 (31/12)',
  body: 'Trang phục dân tộc (18g30–20g00): Bốc thăm dân tộc, chuẩn bị tối thiểu 4 bộ nam nữ kèm thuyết trình. Hóa trang sắc xuân (20g00–21g30): Tự thiết kế từ vật liệu tái chế/giá rẻ (lon, áo mưa, giấy báo, chai nhựa...), yêu cầu Nam trình diễn trang phục nữ và ngược lại (tối thiểu 2 nam, 2 nữ). Tối đa 5 phút/trại.'
}, {
  title: '5. Tìm hiểu truyền thống văn hóa các dân tộc Việt Nam',
  badge: '11g00 – 11g30 (31/12)',
  body: 'Chủ đề truyền thống văn hóa các dân tộc Việt Nam nhân dịp ngày 24/11 được chọn làm Ngày Văn hóa Việt Nam. Số lượng trại sinh tham gia hội thi đảm bảo 100%.'
}, {
  title: '6. Thiết kế Áo trại / Logo trại',
  badge: 'Nộp trước 17g00 10/12',
  body: 'Các trại tự thiết kế áo trại theo ý nghĩa tên hoa của tiểu trại mình và bám sát chủ đề Xuân Đinh Mùi 2027. Nộp bản vẽ logo về BTC trước 17g00 ngày 10/12/2026.'
}, {
  title: '7. Báo tường / Thư pháp / Thiệp xuân',
  badge: 'Nộp trước 21g00 30/12',
  body: 'Chủ đề chào mừng năm mới 2027, Tết cổ truyền, lễ hội và hoạt động xuân. Thể loại: Tản văn, thơ, truyện ngắn, cảm nghĩ, câu đố... Báo tường thể hiện trên 01 mặt giấy A0 (vẽ trực tiếp hoặc dán); thư pháp và thiệp xuân trình bày trên khổ giấy phù hợp.'
}, {
  title: '8. Thi Chưng mâm ngũ quả',
  badge: '09g30 – 11g00 (31/12)',
  body: 'Thực hiện trong 30 phút tại Sân thể thao KTX, đảm bảo tối thiểu 5 loại quả kèm khay bày và nguyên liệu tự chuẩn bị. Sau khi hoàn thiện, dọn vệ sinh sạch sẽ tại khu vực và thuyết trình ý nghĩa mâm cỗ ngày Tết trước BGK.'
}, {
  title: '9. Thi Đồng diễn Semaphore',
  badge: '16g00 – 17g00 (31/12)',
  body: 'Mỗi tiểu trại cử tối thiểu 10 trại sinh đồng diễn Semaphore trên nền nhạc tự chọn, thời lượng từ 2 đến 5 phút. Nội dung truyền tải thông điệp truyền thống Nhà trường, Ký túc xá, Tết dân tộc và hô Slogan Tiểu trại.'
}, {
  title: '10. Thi Nhảy dân vũ',
  badge: '09g30 – 11g00 (31/12)',
  body: 'Tối thiểu 50% trại sinh tiểu trại tham gia, thời gian tối đa 7 phút. Dàn dựng trên nền nhạc và lời các ca khúc dân gian lưu hành tại Việt Nam (không dùng nhạc nước ngoài); khuyến khích đạo cụ cờ, hoa, bông tua, lụa, nón và hô khẩu hiệu.'
}, {
  title: '11. Phiên chợ quê (Gian hàng ẩm thực)',
  badge: '08g30 – 09g30+ (31/12)',
  body: 'Mỗi tiểu trại chuẩn bị 01 gian hàng (3–4 món ăn/uống), hạn chế nấu nướng trực tiếp; bắt buộc có ít nhất 01 món đặc sản của dân tộc mà trại đã bốc thăm. Chỉ giao dịch bằng phiếu mua hàng của BTC (không dùng tiền mặt); xét giải theo tổng tiền phiếu thu được nhiều nhất.'
}, {
  title: '12. Trò chơi liên hoàn, Trò chơi vận động & Kỷ luật',
  badge: '08g30 – 09g30 & Xuyên suốt',
  body: 'Xếp hạng theo tổng thời gian hoàn thành các trò chơi; được đổi người giữa các trò nhưng cùng một trò hoặc vào vòng trong không được thay người. Kỷ luật: Tuân thủ quy chế HSSV và hiệu lệnh BTC; tuyệt đối không dẫn bạn bè, người thân ngoài KTX vào khuôn viên Ký túc xá.'
}];
var BGK_16_COLS = [{
  k: 'D_DungTrai',
  l: 'Dựng trại',
  monMap: 'M_DungTrai'
}, {
  k: 'D_TCDanGian',
  l: 'TC Dân gian',
  monMap: 'M_TCVD'
}, {
  k: 'D_TCLienHoan',
  l: 'TC Liên hoàn',
  monMap: 'M_LH'
}, {
  k: 'D_TroChoiLon',
  l: 'Trò chơi lớn',
  monMap: 'M_TroChoiLon'
}, {
  k: 'D_TrangNguyen',
  l: 'Văn hóa DT 24/11',
  monMap: 'M_TrangNguyen'
}, {
  k: 'D_MamNguQua',
  l: 'Mâm ngũ quả',
  monMap: 'M_NguQua'
}, {
  k: 'D_DanVu',
  l: 'Nhảy dân vũ',
  monMap: 'M_DanVu'
}, {
  k: 'D_Semaphore',
  l: 'Semaphore',
  monMap: 'M_Semaphore'
}, {
  k: 'D_TrangPhuc',
  l: 'Áo dài / DT',
  monMap: 'M_DanToc'
}, {
  k: 'D_HoaTrang',
  l: 'Hóa trang Xuân',
  monMap: 'M_HoaTrang'
}, {
  k: 'D_DieuNhayVN',
  l: 'Điệu nhảy VN',
  monMap: 'M_DieuNhayVN'
}, {
  k: 'D_BaoTuong',
  l: 'Báo tường',
  monMap: 'M_BaoTuong'
}, {
  k: 'D_ThuPhap',
  l: 'Thư pháp',
  monMap: ''
}, {
  k: 'D_CamNhan',
  l: 'Phiên chợ quê',
  monMap: 'M_PhienChoQue'
}, {
  k: 'D_ThiepXuan',
  l: 'Thiệp Xuân',
  monMap: ''
}, {
  k: 'D_Logo',
  l: 'Áo trại / Logo',
  monMap: 'M_AoTrai'
}];
var EVAL_META = {
  TS_XUAT_SAC: {
    title: 'Trại sinh hoàn thành xuất sắc nhiệm vụ',
    desc: 'Thang 100 điểm (≥90đ: Hoàn thành xuất sắc nhiệm vụ • 80–89đ: Hoàn thành tốt • <80đ: Hoàn thành).',
    tc: ['TC1: Kỷ luật & Trách nhiệm (25đ)', 'TC2: Tham gia phong trào (25đ)', 'TC3: Tinh thần đồng đội (25đ)', 'TC4: Sáng kiến đóng góp (25đ)'],
    defaultRole: 'Trại sinh'
  },
  TS_TIEU_BIEU: {
    title: 'Trại sinh Tiêu biểu Hội trại Xuân 2027',
    desc: 'Thang 100 điểm (≥90đ: Trại sinh tiêu biểu • 80–89đ: Trại sinh tích cực • <80đ: Đạt).',
    tc: ['TC1: Xung kích thi đua (25đ)', 'TC2: Tác phong văn minh KTX (25đ)', 'TC3: Lan tỏa tích cực (25đ)', 'TC4: Thành tích nổi bật (25đ)'],
    defaultRole: 'Trại sinh'
  },
  TT_TP: {
    title: 'Đánh giá Trại trưởng / Trại phó',
    desc: 'Thang 100 điểm dành cho Thường trực BTC đánh giá công tác điều hành tiểu trại (≥90đ: Xuất sắc • 80–89đ: Tốt • 65–79đ: Hoàn thành).',
    tc: ['TC1: Điều hành & Phân công (25đ)', 'TC2: Quân số & An toàn PCCC (25đ)', 'TC3: Chất lượng 15 môn thi (25đ)', 'TC4: Phối hợp BTC đúng giờ (25đ)'],
    defaultRole: 'Trại trưởng'
  },
  BTC: {
    title: 'Đánh giá Thành viên Ban Tổ chức',
    desc: 'Thang 100 điểm dành cho Thường trực BTC đánh giá Thành viên BTC / Tiểu ban (≥90đ: Xuất sắc • 80–89đ: Tốt • 65–79đ: Hoàn thành).',
    tc: ['TC1: Hoàn thành NV tiểu ban (25đ)', 'TC2: Trực chiến 30–31/12 (25đ)', 'TC3: Chủ động xử lý tình huống (25đ)', 'TC4: Kỷ luật & Phối hợp (25đ)'],
    defaultRole: 'Thành viên BTC'
  }
};
function getDraft2027ScheduleList(withDemoSample) {
  return [{
    ID: 'LT01',
    Ngay: '30/12/2026',
    ThoiGian: '19g00 – 20g30',
    NoiDung: 'Tập trung trại sinh, tham gia nhập trại; Phân chia trại, dựng trại và trang trí trại; Thu báo tường (trước 21g00), nộp bảng thiết kế logo.',
    PhuTrach: 'BTC, Trại trưởng, 15 Tiểu trại',
    TrangThai: withDemoSample ? 'Hoàn thành' : 'Chưa chạy'
  }, {
    ID: 'LT02',
    Ngay: '30/12/2026',
    ThoiGian: '20g30 – 22g00',
    NoiDung: 'Tổng duyệt các nội dung Trại Xuân năm 2027; Chạy sân khấu trình diễn trang phục dân tộc, hóa trang sắc xuân.',
    PhuTrach: 'Tiểu ban Kỹ thuật, BTC, 15 Tiểu trại',
    TrangThai: withDemoSample ? 'Đang diễn ra' : 'Chưa chạy'
  }, {
    ID: 'LT03',
    Ngay: '31/12/2026',
    ThoiGian: '07g00 – 07g45',
    NoiDung: 'Tập trung trại sinh, hoạt náo đầu giờ.',
    PhuTrach: 'BTC, Trại trưởng, Trại phó',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT04',
    Ngay: '31/12/2026',
    ThoiGian: '07g45 – 08g30',
    NoiDung: 'Khai mạc Trại xuân Đinh Mùi năm 2027.',
    PhuTrach: 'Ban Giám đốc KTX, Thường trực BTC',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT05',
    Ngay: '31/12/2026',
    ThoiGian: '08g30 – 09g30',
    NoiDung: 'Trò chơi liên hoàn, trò chơi vận động & Phiên chợ quê (gian hàng ẩm thực bán bằng phiếu BTC).',
    PhuTrach: 'Tiểu ban Trò chơi, CTV, 15 Tiểu trại',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT06',
    Ngay: '31/12/2026',
    ThoiGian: '09g30 – 11g00',
    NoiDung: 'Thi nhảy dân vũ (tối thiểu 50% trại sinh) & Thi chưng mâm ngũ quả (Sân thể thao KTX) • BGK chấm trại Đợt 1 (09g00 – 10g30).',
    PhuTrach: 'BGK, Tiểu ban Nội dung, 15 Tiểu trại',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT07',
    Ngay: '31/12/2026',
    ThoiGian: '11g00 – 11g30',
    NoiDung: 'Thi tìm hiểu truyền thống văn hóa của các dân tộc Việt Nam nhân dịp ngày 24/11 được chọn làm Ngày Văn hóa Việt Nam (100% trại sinh).',
    PhuTrach: 'BGK, Tiểu ban Nội dung, Toàn thể trại sinh',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT08',
    Ngay: '31/12/2026',
    ThoiGian: '12g00 – 14g00',
    NoiDung: 'Ăn cơm trưa & nghỉ ngơi tại tiểu trại.',
    PhuTrach: '15 Tiểu trại, Hậu cần',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT09',
    Ngay: '31/12/2026',
    ThoiGian: '14g00 – 16g00',
    NoiDung: 'Trò chơi lớn (vượt 7 trạm thử thách, giải mật thư & tìm kho báu; Trại trưởng điểm danh báo BTC trước giờ thi).',
    PhuTrach: 'Tiểu ban Trò chơi, CTV, Trại trưởng',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT10',
    Ngay: '31/12/2026',
    ThoiGian: '16g00 – 17g00',
    NoiDung: 'Thi đồng diễn Semaphore (2–5 phút/trại, tối thiểu 10 trại sinh, hô Slogan tiểu trại).',
    PhuTrach: 'BGK, Tiểu ban Nội dung',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT11',
    Ngay: '31/12/2026',
    ThoiGian: '17g00 – 18g30',
    NoiDung: 'Thi điệu nhảy Việt Nam (02 điệu nhảy bắt buộc, tối thiểu 6 cặp nam nữ) • Trại sinh nghỉ ngơi, dùng cơm chiều.',
    PhuTrach: 'BGK, Kỹ thuật, 15 Tiểu trại',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT12',
    Ngay: '31/12/2026',
    ThoiGian: '18g30 – 20g00',
    NoiDung: 'Thi trình diễn “Trang phục dân tộc” (bốc thăm dân tộc, tối thiểu 4 bộ nam nữ, tối đa 5 phút).',
    PhuTrach: 'BGK, Kỹ thuật, 15 Tiểu trại',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT13',
    Ngay: '31/12/2026',
    ThoiGian: '20g00 – 21g30',
    NoiDung: 'Thi hóa trang sắc xuân (vật liệu tái chế, nam trình diễn trang phục nữ & ngược lại, tối thiểu 2 nam 2 nữ).',
    PhuTrach: 'BGK, Kỹ thuật, 15 Tiểu trại',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT14',
    Ngay: '31/12/2026',
    ThoiGian: '21g30 – 22g30',
    NoiDung: 'Công tác chuẩn bị lửa trại • BGK chấm điểm trại Đợt 2 (21g30 – 22g00 trước lửa trại).',
    PhuTrach: 'Tiểu ban Hoạt náo, An ninh PCCC, BGK',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT15',
    Ngay: '31/12/2026',
    ThoiGian: '22g30 – 23g30',
    NoiDung: 'Vui lửa trại chào mừng năm mới 2027.',
    PhuTrach: 'BTC, Toàn thể trại sinh',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT16',
    Ngay: '31/12/2026',
    ThoiGian: '23g30 – 23g59',
    NoiDung: 'Giám đốc Ký túc xá chúc mừng năm mới 2027.',
    PhuTrach: 'Giám đốc KTX, Thường trực BTC',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT17',
    Ngay: '01/01/2027',
    ThoiGian: '00g00 – 00g15',
    NoiDung: 'Đón năm mới 2027.',
    PhuTrach: 'Ban Giám đốc KTX, BTC, Toàn thể trại sinh',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT18',
    Ngay: '01/01/2027',
    ThoiGian: '00g15 – 00g30',
    NoiDung: 'Tổng kết trao thưởng Hội trại Xuân Đinh Mùi 2027.',
    PhuTrach: 'Ban Giám đốc KTX, Thường trực BTC',
    TrangThai: 'Chưa chạy'
  }, {
    ID: 'LT19',
    Ngay: '01/01/2027',
    ThoiGian: '01g00 – 01g30',
    NoiDung: 'Trại sinh dọn dẹp vệ sinh khu vực trại & BGK chấm điểm trại Đợt 3.',
    PhuTrach: 'BGK, 15 Tiểu trại, An ninh',
    TrangThai: 'Chưa chạy'
  }];
}
function getDraft2027MonThiList() {
  return [{
    MaMon: 'M_TapTrung',
    TenMon: 'Tập trung / Hoạt náo đầu giờ',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }, {
    MaMon: 'M_LH',
    TenMon: 'Trò chơi Liên hoàn (LH)',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }, {
    MaMon: 'M_TCVD',
    TenMon: 'Trò chơi Vận động (TCVĐ)',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }, {
    MaMon: 'M_KeoCo',
    TenMon: 'Kéo co',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }, {
    MaMon: 'M_TrangNguyen',
    TenMon: 'Tìm hiểu Văn hóa Dân tộc VN (24/11)',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }, {
    MaMon: 'M_NguQua',
    TenMon: 'Chưng Mâm ngũ quả',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }, {
    MaMon: 'M_DungTrai',
    TenMon: 'Thiết kế, Dựng & Trang trí trại',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }, {
    MaMon: 'M_BaoTuong',
    TenMon: 'Báo tường / Thư pháp / Thiệp xuân',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }, {
    MaMon: 'M_TroChoiLon',
    TenMon: 'Trò chơi lớn (7 trạm mật thư)',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }, {
    MaMon: 'M_DanVu',
    TenMon: 'Nhảy Dân vũ',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }, {
    MaMon: 'M_HoaTrang',
    TenMon: 'Hóa trang sắc xuân (Tái chế)',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }, {
    MaMon: 'M_DanToc',
    TenMon: 'Trình diễn Trang phục Dân tộc',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }, {
    MaMon: 'M_DieuNhayVN',
    TenMon: 'Điệu nhảy Việt Nam (2 điệu bắt buộc)',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }, {
    MaMon: 'M_Semaphore',
    TenMon: 'Đồng diễn Semaphore',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }, {
    MaMon: 'M_AoTrai',
    TenMon: 'Thiết kế Áo trại / Logo trại',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }, {
    MaMon: 'M_PhienChoQue',
    TenMon: 'Phiên chợ quê (Phiếu mua hàng)',
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  }];
}
var CLIENT_LEGACY_DEMO_MSSV_ = {
  '4901104001': 1,
  '4901601002': 1,
  '5001101003': 1,
  '5001901004': 1,
  '4901103005': 1,
  '4901701006': 1,
  '5001201007': 1,
  '5001902008': 1,
  '4901301009': 1,
  '4901602010': 1,
  '5001603011': 1,
  '5001751012': 1,
  '4901104013': 1,
  '4901701014': 1,
  '5001101015': 1,
  '5001901016': 1,
  '4901401017': 1,
  '4901601018': 1,
  '5001702019': 1,
  '5001703020': 1,
  '4901501021': 1,
  '4501104088': 1,
  '5001901022': 1,
  '4901104023': 1,
  '5001701024': 1,
  '4801104010': 1,
  '4901601025': 1,
  '4801101026': 1,
  '4801901027': 1,
  '4901104031': 1,
  '4901104032': 1,
  '4901601033': 1,
  '5001101034': 1,
  '5001901035': 1,
  '5001104036': 1
};
function isClientLegacyDemo_(mssvVal, emailVal) {
  return false;
}
function purgeClientLegacyDemoRecords(dbObj) {
  if (!dbObj) return;
  if (Array.isArray(dbObj.students)) dbObj.students = dbObj.students.filter(function (s) {
    return !isClientLegacyDemo_(s.MSSV, s.Email) && !(String(s.HoTen || '').indexOf('Sinh viên ') === 0 && s.PhongO === 'KTX HCMUE');
  });
  if (Array.isArray(dbObj.regs)) dbObj.regs = dbObj.regs.filter(function (r) {
    return !isClientLegacyDemo_(r.MSSV, r.Email);
  });
  if (Array.isArray(dbObj.shirtRegs)) dbObj.shirtRegs = dbObj.shirtRegs.filter(function (sr) {
    return !isClientLegacyDemo_(sr.MSSV, sr.Email);
  });
  if (Array.isArray(dbObj.keoCo)) dbObj.keoCo = dbObj.keoCo.filter(function (k) {
    return !isClientLegacyDemo_(k.MSSV, '');
  });
  if (Array.isArray(dbObj.danhGiaThiDua)) dbObj.danhGiaThiDua = dbObj.danhGiaThiDua.filter(function (x) {
    return !isClientLegacyDemo_(x.MSSV, '');
  });
  if (dbObj.attendance && _typeof(dbObj.attendance) === 'object') {
    Object.keys(dbObj.attendance).forEach(function (k) {
      var idx = k.lastIndexOf('_');
      if (idx !== -1 && isClientLegacyDemo_('', k.slice(idx + 1))) delete dbObj.attendance[k];
    });
  }
}
function getShirtRegRecordForCamper(camperOrMssvOrEmail, dbRef) {
  var targetDb = dbRef || DB;
  if (!targetDb || !Array.isArray(targetDb.shirtRegs)) return null;
  var mk = '',
    ek = '';
  if (_typeof(camperOrMssvOrEmail) === 'object' && camperOrMssvOrEmail) {
    mk = normMssvClient(camperOrMssvOrEmail.MSSV);
    ek = String(camperOrMssvOrEmail.Email || '').trim().toLowerCase();
  } else {
    var raw = String(camperOrMssvOrEmail || '').trim();
    mk = normMssvClient(raw);
    ek = raw.toLowerCase();
  }
  return targetDb.shirtRegs.find(function (sr) {
    return (sr.SizeAo || sr.LinkAnhChanDung) && (mk && normMssvClient(sr.MSSV) === mk || ek && ek.indexOf('@') !== -1 && String(sr.Email || '').toLowerCase() === ek);
  }) || null;
}
function getCamperPortraitUrl(camperOrSr, dbRef) {
  if (!camperOrSr) return '';
  if (camperOrSr.LinkAnhChanDung) return String(camperOrSr.LinkAnhChanDung).trim();
  var sr = getShirtRegRecordForCamper(camperOrSr, dbRef || DB);
  return sr && sr.LinkAnhChanDung ? String(sr.LinkAnhChanDung).trim() : '';
}
function syncClientShirtRegsToMainRegs(dbRef) {
  var targetDb = dbRef || DB;
  if (!targetDb || !Array.isArray(targetDb.regs)) return;
  if (!Array.isArray(targetDb.shirtRegs)) targetDb.shirtRegs = [];
  var campMap = {};
  (targetDb.camps || []).forEach(function (c) {
    campMap[c.MaTrai] = c;
  });
  targetDb.shirtRegs.forEach(function (sr) {
    var mk = normMssvClient(sr.MSSV);
    var ek = String(sr.Email || '').toLowerCase();
    var reg = targetDb.regs.find(function (r) {
      return mk && normMssvClient(r.MSSV) === mk || ek && String(r.Email || '').toLowerCase() === ek;
    });
    if (reg) {
      if (!sr.MSSV && reg.MSSV) sr.MSSV = reg.MSSV;
      if (!sr.Email && reg.Email) sr.Email = reg.Email;
      if (!sr.HoTen && reg.HoTen) sr.HoTen = reg.HoTen;
      if (!sr.GioiTinh && reg.GioiTinh) sr.GioiTinh = reg.GioiTinh;
      if (!sr.PhongO && reg.PhongO) sr.PhongO = reg.PhongO;
      if (!sr.SDT && reg.SDT) sr.SDT = reg.SDT;
      if (!sr.MaTrai && reg.MaTrai) sr.MaTrai = reg.MaTrai;
      var cObj = campMap[sr.MaTrai || reg.MaTrai] || {};
      if (!sr.TenTrai && cObj.TenTrai) sr.TenTrai = cObj.TenTrai;
      if (!sr.MauAo && cObj.MauAo) sr.MauAo = cObj.MauAo;
      if (!sr.LinkAnhChanDung && reg.LinkAnhChanDung) {
        sr.LinkAnhChanDung = reg.LinkAnhChanDung;
        sr.FileIdAnhChanDung = reg.FileIdAnhChanDung || '';
        sr.ThoiGianTaiAnh = reg.ThoiGianTaiAnh || '';
        sr.DungLuongAnhKB = Number(reg.DungLuongAnhKB) || 0;
        sr.TrangThaiDuyetAnh = reg.TrangThaiDuyetAnh || 'Chờ duyệt';
        sr.NguoiDuyetAnh = reg.NguoiDuyetAnh || '';
        sr.ThoiGianDuyetAnh = reg.ThoiGianDuyetAnh || '';
        sr.GhiChuDuyetAnh = reg.GhiChuDuyetAnh || '';
        sr.TrangThaiMailDuyetAnh = reg.TrangThaiMailDuyetAnh || '';
        sr.ThoiGianMailDuyetAnh = reg.ThoiGianMailDuyetAnh || '';
      }
    }
  });
  targetDb.regs.forEach(function (r) {
    var sr = getShirtRegRecordForCamper(r, targetDb);
    if (sr) {
      if (sr.SizeAo) {
        r.SizeAo = sr.SizeAo;
        r.SoLanDoiSize = Number(sr.SoLanDoiSize) || 0;
      }
      if (sr.LinkAnhChanDung) {
        r.LinkAnhChanDung = sr.LinkAnhChanDung;
        r.FileIdAnhChanDung = sr.FileIdAnhChanDung || r.FileIdAnhChanDung || '';
        r.ThoiGianTaiAnh = sr.ThoiGianTaiAnh || r.ThoiGianTaiAnh || '';
        var mergedKB = Number(sr.DungLuongAnhKB) || Number(r.DungLuongAnhKB) || 0;
        sr.DungLuongAnhKB = mergedKB;
        r.DungLuongAnhKB = mergedKB;
        var normSt = normalizeClientPortraitApprovalStatus_(sr.TrangThaiDuyetAnh || r.TrangThaiDuyetAnh, true);
        sr.TrangThaiDuyetAnh = normSt;
        r.TrangThaiDuyetAnh = normSt;
        r.NguoiDuyetAnh = sr.NguoiDuyetAnh || r.NguoiDuyetAnh || '';
        r.ThoiGianDuyetAnh = sr.ThoiGianDuyetAnh || r.ThoiGianDuyetAnh || '';
        r.GhiChuDuyetAnh = sr.GhiChuDuyetAnh || r.GhiChuDuyetAnh || '';
        r.TrangThaiMailDuyetAnh = sr.TrangThaiMailDuyetAnh || r.TrangThaiMailDuyetAnh || '';
        r.ThoiGianMailDuyetAnh = sr.ThoiGianMailDuyetAnh || r.ThoiGianMailDuyetAnh || '';
        sr.NguoiDuyetAnh = r.NguoiDuyetAnh;
        sr.ThoiGianDuyetAnh = r.ThoiGianDuyetAnh;
        sr.GhiChuDuyetAnh = r.GhiChuDuyetAnh;
        sr.TrangThaiMailDuyetAnh = r.TrangThaiMailDuyetAnh;
        sr.ThoiGianMailDuyetAnh = r.ThoiGianMailDuyetAnh;
      }
    } else if (r.LinkAnhChanDung) {
      r.TrangThaiDuyetAnh = normalizeClientPortraitApprovalStatus_(r.TrangThaiDuyetAnh, true);
    }
  });
}
function ensureV42CampAndUiSchema(dbObj) {
  if (!dbObj || !dbObj.config) return dbObj;
  if (dbObj.bracket !== undefined) delete dbObj.bracket;
  purgeClientLegacyDemoRecords(dbObj);
  if (!dbObj.config.DanhSachSizeAo || String(dbObj.config.DanhSachSizeAo).replace(/\s+/g, '').toUpperCase() === 'S,M,L,XL,XXL,XXXL') {
    dbObj.config.DanhSachSizeAo = 'S,M,L,XL,XXL';
  }
  if (!Array.isArray(dbObj.shirtRegs)) dbObj.shirtRegs = [];
  if (!Array.isArray(dbObj.reportRequests)) dbObj.reportRequests = [];
  if (!Array.isArray(dbObj.reportSubmissions)) dbObj.reportSubmissions = [];
  syncClientShirtRegsToMainRegs(dbObj);
  var uiDef = (typeof DEFAULT_UI_CONFIG === "undefined" ? "undefined" : _typeof(DEFAULT_UI_CONFIG)) === 'object' && DEFAULT_UI_CONFIG ? DEFAULT_UI_CONFIG : {};
  Object.keys(uiDef).forEach(function (k) {
    if (dbObj.config[k] === undefined || dbObj.config[k] === null || dbObj.config[k] === '') {
      dbObj.config[k] = uiDef[k];
    }
  });
  if (Array.isArray(dbObj.camps)) {
    dbObj.camps.forEach(function (c) {
      if (c.BTCPhuTrach3 === undefined) c.BTCPhuTrach3 = '';
      if (c.DanTocBocTham === undefined) c.DanTocBocTham = '';
    });
    if (!dbObj.camps.some(function (c) {
      return c.MaTrai === 'TT15';
    })) {
      var th15 = CAMP_THEMES[14];
      dbObj.camps.push({
        MaTrai: 'TT15',
        TenTrai: 'Tiểu trại 15 – Trại Cựu sinh viên',
        ThayCoPhuTrach: 'Ban Liên lạc Cựu sinh viên KTX',
        SVThucTap: 'Hỗ trợ Ban Liên lạc CSV',
        BTCPhuTrach1: 'Đại diện BTC phụ trách TT15',
        BTCPhuTrach2: '',
        BTCPhuTrach3: '',
        TraiTruong: 'Đại diện BLL Cựu sinh viên KTX',
        TraiPho1: 'Phó BLL Cựu sinh viên 1',
        TraiPho2: '',
        TraiPho3: '',
        ThuQuy: 'Thủ quỹ Trại Cựu sinh viên',
        MaxNam: 25,
        MaxNu: 25,
        LinkZalo: 'https://zalo.me/g/traixuan2027ktxhcmue15',
        MauAo: th15[1],
        MaMauAo: th15[2],
        GhiChu: th15[3],
        DanTocBocTham: ''
      });
    }
    if (Array.isArray(dbObj.diemToanDoan) && !dbObj.diemToanDoan.some(function (x) {
      return x.MaTrai === 'TT15';
    })) {
      var row15 = {
        MaTrai: 'TT15',
        QT_TratTu: 0,
        QT_DiemCong: 0,
        QT_DiemTru: 0,
        QT_HoTroSe: 0,
        QT_KichLua: 0,
        QT_VanNgheKM: 0,
        QT_DungTrai: 0,
        TH_TDDNVN: 0,
        TH_THSe: 0,
        TH_TDSemaphore: 0,
        TT_L1: 0,
        TT_L2: 0,
        GhiChu: ''
      };
      getDraft2027MonThiList().forEach(function (m) {
        row15[m.MaMon] = 'KHONG';
      });
      dbObj.diemToanDoan.push(row15);
    }
    if (Array.isArray(dbObj.diemThi) && !dbObj.diemThi.some(function (x) {
      return x.MaTrai === 'TT15';
    })) {
      dbObj.diemThi.push({
        MaTrai: 'TT15',
        D_DungTrai: 0,
        D_TCDanGian: 0,
        D_TCLienHoan: 0,
        D_TroChoiLon: 0,
        D_TrangNguyen: 0,
        D_MamNguQua: 0,
        D_DanVu: 0,
        D_Semaphore: 0,
        D_TrangPhuc: 0,
        D_HoaTrang: 0,
        D_DieuNhayVN: 0,
        D_BaoTuong: 0,
        D_ThuPhap: 0,
        D_CamNhan: 0,
        D_ThiepXuan: 0,
        D_Logo: 0,
        D_KyLuat: 0,
        GhiChuKL: ''
      });
    }
    if (Array.isArray(dbObj.bocTham) && !dbObj.bocTham.some(function (x) {
      return x.MaTrai === 'TT15';
    })) {
      dbObj.bocTham.push({
        MaTrai: 'TT15',
        Dot1_KetQua: '',
        Dot1_GhiChu: '',
        Dot2_KetQua: '',
        Dot2_GhiChu: '',
        Dot3_KetQua: '',
        Dot3_GhiChu: '',
        CapNhatLuc: '',
        NguoiCapNhat: ''
      });
    }
  }
  if (Array.isArray(dbObj.users)) {
    dbObj.users.forEach(function (u) {
      if (u.Email === undefined) u.Email = '';
      if (u.TrangThaiMailTK === undefined) u.TrangThaiMailTK = 'Chưa gửi';
      if (u.ThoiGianGuiMailTK === undefined) u.ThoiGianGuiMailTK = '';
    });
  }
  if (!Array.isArray(dbObj.permMatrix)) dbObj.permMatrix = [];
  if (!Array.isArray(dbObj.users)) dbObj.users = [];
  if (!Array.isArray(dbObj.students)) dbObj.students = [];
  if (!Array.isArray(dbObj.regs)) dbObj.regs = [];
  if (!Array.isArray(dbObj.shirtRegs)) dbObj.shirtRegs = [];
  if (!Array.isArray(dbObj.lichTrinh)) dbObj.lichTrinh = [];
  if (!Array.isArray(dbObj.kinhPhi)) dbObj.kinhPhi = [];
  if (!Array.isArray(dbObj.phanCong)) dbObj.phanCong = [];
  if (!Array.isArray(dbObj.cauHinhMonThi)) dbObj.cauHinhMonThi = [];
  if (!Array.isArray(dbObj.diemToanDoan)) dbObj.diemToanDoan = [];
  if (!Array.isArray(dbObj.diemThi)) dbObj.diemThi = [];
  if (!Array.isArray(dbObj.bocTham)) dbObj.bocTham = [];
  if (!Array.isArray(dbObj.keoCo)) dbObj.keoCo = [];
  if (!Array.isArray(dbObj.danhGiaThiDua)) dbObj.danhGiaThiDua = [];
  if (!dbObj.attendance || typeof dbObj.attendance !== 'object') dbObj.attendance = {};
  if (dbObj.safety !== undefined) {
    delete dbObj.safety;
  }
  return dbObj;
}
function autoApplyDraftProgram2027(dbObj, force) {
  if (!dbObj || !dbObj.config) return dbObj;
  ensureV42CampAndUiSchema(dbObj);
  if (!force && dbObj.config.PhienBanChuongTrinh === PROGRAM_VERSION) return dbObj;
  dbObj.config.ChuDeHoiTrai = 'SINH VIÊN KÝ TÚC XÁ MỪNG XUÂN ĐINH MÙI NĂM 2027';
  dbObj.config.NgayToChuc = 'Từ 19g00 ngày 30/12/2026 đến 00g30 ngày 01/01/2027';
  dbObj.config.DiaDiem = 'Khuôn viên Ký túc xá Trường Đại học Sư phạm TP.HCM (351A Đường Lạc Long Quân, Phường Hòa Bình, TP.HCM)';
  dbObj.config.MoTaNoiDung = 'Chủ đề hội trại: "SINH VIÊN KÝ TÚC XÁ MỪNG XUÂN ĐINH MÙI NĂM 2027" (tên 15 tiểu trại là các loài hoa). Hoạt động diễn ra từ 19g00 ngày 30/12/2026 đến 00g30 ngày 01/01/2027 gồm: Thiết kế dựng trại & trang trí (chấm 3 đợt), Báo tường A0/Thư pháp/Thiệp xuân, Thiết kế áo trại/logo, Trò chơi liên hoàn & vận động, Phiên chợ quê (bán bằng phiếu BTC), Nhảy dân vũ, Chưng mâm ngũ quả, Tìm hiểu truyền thống văn hóa các dân tộc Việt Nam (nhân Ngày Văn hóa Việt Nam 24/11), Trò chơi lớn 7 trạm mật thư, Đồng diễn Semaphore, Điệu nhảy Việt Nam, Trình diễn Trang phục dân tộc, Hóa trang sắc xuân tái chế, Vui lửa trại, Đón năm mới 2027 và Tổng kết trao thưởng.';
  dbObj.config.PhienBanChuongTrinh = PROGRAM_VERSION;
  dbObj.lichTrinh = getDraft2027ScheduleList(false);
  dbObj.cauHinhMonThi = getDraft2027MonThiList();
  if (Array.isArray(dbObj.diemToanDoan)) {
    dbObj.diemToanDoan.forEach(function (d) {
      if (d.M_PhienChoQue === undefined) d.M_PhienChoQue = 'KHONG';
    });
  }
  if (Array.isArray(dbObj.camps)) {
    dbObj.camps.forEach(function (c) {
      if (c.BTCPhuTrach1 === undefined) c.BTCPhuTrach1 = c.BTCPhuTrach || '';
      if (c.BTCPhuTrach2 === undefined) c.BTCPhuTrach2 = '';
      if (c.BTCPhuTrach3 === undefined) c.BTCPhuTrach3 = '';
      if (c.DanTocBocTham === undefined) c.DanTocBocTham = '';
      if (c.TraiPho3 === undefined) c.TraiPho3 = '';
      if (c.ThuQuy === undefined) c.ThuQuy = '';
      if (c.SDTTraiTruong === undefined) c.SDTTraiTruong = '';
    });
    if (!dbObj.camps.some(function (c) {
      return c.MaTrai === 'TT15';
    })) {
      var th15 = CAMP_THEMES[14];
      dbObj.camps.push({
        MaTrai: 'TT15',
        TenTrai: 'Tiểu trại 15 – Trại Cựu sinh viên',
        ThayCoPhuTrach: 'Ban Liên lạc Cựu sinh viên KTX',
        SVThucTap: 'Hỗ trợ Ban Liên lạc CSV',
        BTCPhuTrach1: 'Đại diện BTC phụ trách TT15',
        BTCPhuTrach2: '',
        BTCPhuTrach3: '',
        TraiTruong: 'Đại diện BLL Cựu sinh viên KTX',
        TraiPho1: 'Phó BLL Cựu sinh viên 1',
        TraiPho2: '',
        TraiPho3: '',
        ThuQuy: 'Thủ quỹ Trại Cựu sinh viên',
        MaxNam: 25,
        MaxNu: 25,
        LinkZalo: 'https://zalo.me/g/traixuan2027ktxhcmue15',
        MauAo: th15[1],
        MaMauAo: th15[2],
        GhiChu: th15[3],
        DanTocBocTham: ''
      });
    }
    if (Array.isArray(dbObj.diemToanDoan) && !dbObj.diemToanDoan.some(function (x) {
      return x.MaTrai === 'TT15';
    })) {
      var row15 = {
        MaTrai: 'TT15',
        QT_TratTu: 0,
        QT_DiemCong: 0,
        QT_DiemTru: 0,
        QT_HoTroSe: 0,
        QT_KichLua: 0,
        QT_VanNgheKM: 0,
        QT_DungTrai: 0,
        TH_TDDNVN: 0,
        TH_THSe: 0,
        TH_TDSemaphore: 0,
        TT_L1: 0,
        TT_L2: 0,
        GhiChu: ''
      };
      getDraft2027MonThiList().forEach(function (m) {
        row15[m.MaMon] = 'KHONG';
      });
      dbObj.diemToanDoan.push(row15);
    }
    if (Array.isArray(dbObj.diemThi) && !dbObj.diemThi.some(function (x) {
      return x.MaTrai === 'TT15';
    })) {
      dbObj.diemThi.push({
        MaTrai: 'TT15',
        D_DungTrai: 0,
        D_TCDanGian: 0,
        D_TCLienHoan: 0,
        D_TroChoiLon: 0,
        D_TrangNguyen: 0,
        D_MamNguQua: 0,
        D_DanVu: 0,
        D_Semaphore: 0,
        D_TrangPhuc: 0,
        D_HoaTrang: 0,
        D_DieuNhayVN: 0,
        D_BaoTuong: 0,
        D_ThuPhap: 0,
        D_CamNhan: 0,
        D_ThiepXuan: 0,
        D_Logo: 0,
        D_KyLuat: 0,
        GhiChuKL: ''
      });
    }
    if (Array.isArray(dbObj.bocTham) && !dbObj.bocTham.some(function (x) {
      return x.MaTrai === 'TT15';
    })) {
      dbObj.bocTham.push({
        MaTrai: 'TT15',
        Dot1_KetQua: '',
        Dot1_GhiChu: '',
        Dot2_KetQua: '',
        Dot2_GhiChu: '',
        Dot3_KetQua: '',
        Dot3_GhiChu: '',
        CapNhatLuc: '',
        NguoiCapNhat: ''
      });
    }
  }
  if (dbObj.safety !== undefined) {
    delete dbObj.safety;
  }
  try {
    var sessList = dbObj.config.DanhSachDotDiemDanh ? JSON.parse(dbObj.config.DanhSachDotDiemDanh) : [];
    if (!Array.isArray(sessList)) sessList = [];
    sessList.forEach(function (s) {
      if (!s.cat) s.cat = 'theo_trai';
    });
    var neededDefaults = [{
      "id": "HT1",
      "cat": "hop_trai",
      "name": "Họp tiểu trại lần 1 – Triển khai kế hoạch & bầu BĐH",
      "time": "Trước 10/12/2026"
    }, {
      "id": "HT2",
      "cat": "hop_trai",
      "name": "Họp tiểu trại lần 2 – Chốt thiết kế cổng trại & hậu cần",
      "time": "Trước 28/12/2026"
    }, {
      "id": "LT_DV",
      "cat": "luyen_tap",
      "name": "Luyện tập Nhảy dân vũ & Điệu nhảy Việt Nam",
      "time": "19g30 • Sân KTX"
    }, {
      "id": "LT_SM",
      "cat": "luyen_tap",
      "name": "Luyện tập Đồng diễn Semaphore",
      "time": "19g30 • Sân KTX"
    }, {
      "id": "LT_TP",
      "cat": "luyen_tap",
      "name": "Luyện tập Trang phục dân tộc & Hóa trang",
      "time": "20g00 • Sân KTX"
    }, {
      "id": "S1",
      "cat": "theo_trai",
      "name": "Nhập trại & Dựng trại",
      "time": "19g00 • 30/12/2026"
    }, {
      "id": "S2",
      "cat": "theo_trai",
      "name": "Tập trung & Khai mạc",
      "time": "07g00 • 31/12/2026"
    }, {
      "id": "S_TCL",
      "cat": "theo_trai",
      "name": "Điểm danh trước Trò chơi lớn 7 trạm",
      "time": "13g45 • 31/12/2026"
    }, {
      "id": "S3",
      "cat": "theo_trai",
      "name": "Lửa trại & Đón năm mới 2027",
      "time": "22g30 • 31/12/2026"
    }];
    neededDefaults.forEach(function (defItem) {
      if (!sessList.some(function (x) {
        return x.id === defItem.id;
      })) {
        sessList.push(defItem);
      }
    });
    dbObj.config.DanhSachDotDiemDanh = JSON.stringify(sessList);
  } catch (e) {}
  if (Array.isArray(dbObj.students)) {
    var freshDefaults = buildInitialDatabase(false).students;
    freshDefaults.forEach(function (defSv) {
      var idx = dbObj.students.findIndex(function (x) {
        return defSv.MSSV && String(x.MSSV || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase() === String(defSv.MSSV).replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || String(x.Email || '').toLowerCase() === String(defSv.Email || '').toLowerCase();
      });
      if (idx >= 0) {
        ['NgaySinh', 'SDT', 'Lop', 'Khoa'].forEach(function (k) {
          if (!dbObj.students[idx][k] && defSv[k]) dbObj.students[idx][k] = defSv[k];
        });
      } else {
        dbObj.students.push(defSv);
      }
    });
  }
  return dbObj;
}
function buildInitialDatabase() {
  var withDemoSample = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : true;
  var config = {
    TenHoiTrai: 'HỘI TRẠI XUÂN ĐINH MÙI - NĂM 2027',
    ChuDeHoiTrai: 'SINH VIÊN KÝ TÚC XÁ MỪNG XUÂN ĐINH MÙI NĂM 2027',
    SoKeHoach: 'Số: 128/KH-KTX',
    NgayToChuc: 'Từ 19g00 ngày 30/12/2026 đến 00g30 ngày 01/01/2027',
    DiaDiem: 'Khuôn viên Ký túc xá Trường Đại học Sư phạm TP.HCM (351A Đường Lạc Long Quân, Phường Hòa Bình, TP.HCM)',
    GiamDocKTX: 'GIÁM ĐỐC KÝ TÚC XÁ',
    MoTaNoiDung: 'Chủ đề hội trại: "SINH VIÊN KÝ TÚC XÁ MỪNG XUÂN ĐINH MÙI NĂM 2027" (tên 15 tiểu trại là các loài hoa). Hoạt động diễn ra từ 19g00 ngày 30/12/2026 đến 00g30 ngày 01/01/2027 gồm: Thiết kế dựng trại & trang trí (chấm 3 đợt), Báo tường A0/Thư pháp/Thiệp xuân, Thiết kế áo trại/logo, Trò chơi liên hoàn & vận động, Phiên chợ quê (bán bằng phiếu BTC), Nhảy dân vũ, Chưng mâm ngũ quả, Tìm hiểu truyền thống văn hóa các dân tộc Việt Nam (nhân Ngày Văn hóa Việt Nam 24/11), Trò chơi lớn 7 trạm mật thư, Đồng diễn Semaphore, Điệu nhảy Việt Nam, Trình diễn Trang phục dân tộc, Hóa trang sắc xuân tái chế, Vui lửa trại, Đón năm mới 2027 và Tổng kết trao thưởng.',
    NgayKy: 'Thành phố Hồ Chí Minh, ngày 15 tháng 12 năm 2026',
    MoDangKy: 'TRUE',
    DanhSachSizeAo: 'S,M,L,XL,XXL',
    KeoCo_MaxKg: '600',
    KeoCo_SoChinhThuc: '8',
    KeoCo_SoDuBi: '4',
    HanDangKyTrai: '2026-12-29T23:59',
    HanDangKySizeAo: '2026-12-28T23:59',
    DanhSachDotDiemDanh: '[{"id": "HT1", "cat": "hop_trai", "name": "Họp tiểu trại lần 1 – Triển khai kế hoạch & bầu BĐH", "time": "Trước 10/12/2026"}, {"id": "HT2", "cat": "hop_trai", "name": "Họp tiểu trại lần 2 – Chốt thiết kế cổng trại & hậu cần", "time": "Trước 28/12/2026"}, {"id": "LT_DV", "cat": "luyen_tap", "name": "Luyện tập Nhảy dân vũ & Điệu nhảy Việt Nam", "time": "19g30 • Sân KTX"}, {"id": "LT_SM", "cat": "luyen_tap", "name": "Luyện tập Đồng diễn Semaphore", "time": "19g30 • Sân KTX"}, {"id": "LT_TP", "cat": "luyen_tap", "name": "Luyện tập Trang phục dân tộc & Hóa trang", "time": "20g00 • Sân KTX"}, {"id": "S1", "cat": "theo_trai", "name": "Nhập trại & Dựng trại", "time": "19g00 • 30/12/2026"}, {"id": "S2", "cat": "theo_trai", "name": "Tập trung & Khai mạc", "time": "07g00 • 31/12/2026"}, {"id": "S_TCL", "cat": "theo_trai", "name": "Điểm danh trước Trò chơi lớn 7 trạm", "time": "13g45 • 31/12/2026"}, {"id": "S3", "cat": "theo_trai", "name": "Lửa trại & Đón năm mới 2027", "time": "22g30 • 31/12/2026"}]',
    UI_LoginBadge: 'KÝ TÚC XÁ TRƯỜNG ĐẠI HỌC SƯ PHẠM TP.HCM',
    UI_LoginTitle: 'HỘI TRẠI XUÂN ĐINH MÙI 2027',
    UI_LoginSubtitle: 'Mừng Đảng quang vinh – Mừng Xuân Đinh Mùi • Cổng đăng ký & điều hành hội trại',
    UI_LoginFooter: '351A Đường Lạc Long Quân, Phường Hòa Bình, TP.HCM',
    UI_HeaderTitle: 'HỘI TRẠI XUÂN ĐINH MÙI 2027',
    UI_HeaderSubtitle: 'Ký túc xá Trường Đại học Sư phạm TP.HCM (HCMUE)',
    UI_TimeBadge: '19g00 30/12 – 00g30 01/01/2027',
    UI_HeroBadge: 'SINH VIÊN & CỰU SINH VIÊN KÝ TÚC XÁ MỪNG XUÂN ĐINH MÙI 2027',
    UI_HeroTitle: 'HỘI TRẠI XUÂN ĐINH MÙI – NĂM 2027',
    UI_HeroSubtitle: 'Không gian hội xuân truyền thống gắn kết 15 Tiểu trại sinh viên & cựu sinh viên nội trú Ký túc xá Trường Đại học Sư phạm TP.HCM.',
    UI_HeroImage: '',
    UI_ShowBlossoms: 'TRUE',
    PhienBanChuongTrinh: PROGRAM_VERSION
  };
  var permMatrix = [{
    RoleCode: 'admin',
    RoleName: 'Admin (Quản trị hệ thống)',
    view_dashboard: true,
    edit_schedule: true,
    manage_camps: true,
    edit_own_camp: true,
    input_scores: true,
    view_budget: true,
    edit_budget: true,
    manage_tasks: true,
    manage_students: true,
    print_nd30: true,
    manage_users: true
  }, {
    RoleCode: 'thuong_truc_btc',
    RoleName: 'Thường trực BTC',
    view_dashboard: true,
    edit_schedule: true,
    manage_camps: false,
    edit_own_camp: false,
    input_scores: false,
    view_budget: true,
    edit_budget: false,
    manage_tasks: true,
    manage_students: false,
    print_nd30: true,
    manage_users: false
  }, {
    RoleCode: 'thanh_vien_btc',
    RoleName: 'Thành viên BTC',
    view_dashboard: true,
    edit_schedule: true,
    manage_camps: false,
    edit_own_camp: true,
    input_scores: false,
    view_budget: false,
    edit_budget: false,
    manage_tasks: true,
    manage_students: false,
    print_nd30: false,
    manage_users: false
  }, {
    RoleCode: 'ctv',
    RoleName: 'Cộng tác viên',
    view_dashboard: true,
    edit_schedule: true,
    manage_camps: false,
    edit_own_camp: false,
    input_scores: false,
    view_budget: false,
    edit_budget: false,
    manage_tasks: false,
    manage_students: false,
    print_nd30: false,
    manage_users: false
  }, {
    RoleCode: 'trai_truong',
    RoleName: 'Trại trưởng',
    view_dashboard: true,
    edit_schedule: false,
    manage_camps: false,
    edit_own_camp: true,
    input_scores: false,
    view_budget: false,
    edit_budget: false,
    manage_tasks: false,
    manage_students: false,
    print_nd30: false,
    manage_users: false
  }, {
    RoleCode: 'trai_pho',
    RoleName: 'Trại phó',
    view_dashboard: true,
    edit_schedule: false,
    manage_camps: false,
    edit_own_camp: true,
    input_scores: false,
    view_budget: false,
    edit_budget: false,
    manage_tasks: false,
    manage_students: false,
    print_nd30: false,
    manage_users: false
  }, {
    RoleCode: 'trai_sinh',
    RoleName: 'Trại sinh',
    view_dashboard: true,
    edit_schedule: false,
    manage_camps: false,
    edit_own_camp: false,
    input_scores: false,
    view_budget: false,
    edit_budget: false,
    manage_tasks: false,
    manage_students: false,
    print_nd30: false,
    manage_users: false
  }];
  var users = [{
    Username: 'admin',
    Password: '123456',
    FullName: 'Quản trị hệ thống (Admin)',
    Role: 'admin',
    MaTrai: 'ALL',
    Active: true,
    Email: 'admin.ktx@hcmue.edu.vn',
    TrangThaiMailTK: 'Chưa gửi',
    ThoiGianGuiMailTK: ''
  }, {
    Username: 'thuongtruc',
    Password: '123456',
    FullName: 'Nguyễn Quốc Bảo (Thường trực)',
    Role: 'thuong_truc_btc',
    MaTrai: 'ALL',
    Active: true,
    Email: 'thuongtruc.btc@student.hcmue.edu.vn',
    TrangThaiMailTK: 'Chưa gửi',
    ThoiGianGuiMailTK: ''
  }, {
    Username: 'btc01',
    Password: '123456',
    FullName: 'Lê Thanh Tùng (BTC TT01, TT02)',
    Role: 'thanh_vien_btc',
    MaTrai: 'TT01, TT02',
    Active: true,
    Email: 'btc01.ktx@student.hcmue.edu.vn',
    TrangThaiMailTK: 'Chưa gửi',
    ThoiGianGuiMailTK: ''
  }, {
    Username: 'ctv01',
    Password: '123456',
    FullName: 'Đặng Mỹ Linh (CTV Hội trại)',
    Role: 'ctv',
    MaTrai: 'ALL',
    Active: true,
    Email: '',
    TrangThaiMailTK: 'Chưa gửi',
    ThoiGianGuiMailTK: ''
  }, {
    Username: 'tt01',
    Password: '123456',
    FullName: 'Võ Hoàng Nam (Trại trưởng TT01)',
    Role: 'trai_truong',
    MaTrai: 'TT01',
    Active: true,
    Email: 'tt01.ktx@student.hcmue.edu.vn',
    TrangThaiMailTK: 'Chưa gửi',
    ThoiGianGuiMailTK: ''
  }, {
    Username: 'tp01',
    Password: '123456',
    FullName: 'Phan Bảo Ngọc (Trại phó TT01)',
    Role: 'trai_pho',
    MaTrai: 'TT01',
    Active: true,
    Email: 'tp01.ktx@student.hcmue.edu.vn',
    TrangThaiMailTK: 'Chưa gửi',
    ThoiGianGuiMailTK: ''
  }];
  var leaderNames = ['Võ Hoàng Nam', 'Trần Quốc Tuấn', 'Lê Minh Triết', 'Nguyễn Hải Đăng', 'Phạm Gia Huy', 'Đỗ Quang Vinh', 'Bùi Anh Khoa', 'Hoàng Thảo Vy', 'Ngô Quốc Khánh', 'Đinh Tuấn Kiệt', 'Lý Thành Đạt', 'Trương Minh Nhật', 'Huỳnh Gia Bảo', 'Mai Xuân Trường', 'Đại diện BLL Cựu sinh viên KTX'];
  var teacherNames = ['ThS. Nguyễn Văn Hòa', 'ThS. Trần Thị Mai', 'TS. Lê Quốc Việt', 'ThS. Phạm Thanh Thảo', 'ThS. Võ Minh Tuấn', 'ThS. Đặng Thu Thủy', 'ThS. Bùi Quốc Huy', 'ThS. Hoàng Lan Anh', 'ThS. Ngô Minh Đức', 'ThS. Lý Thanh Tâm', 'ThS. Phan Quốc Cường', 'ThS. Trương Ngọc Bích', 'ThS. Huỳnh Văn Long', 'ThS. Mai Thị Hương', 'Ban Liên lạc Cựu sinh viên KTX'];
  var treasurerNames = ['Trần Ngọc Bích', 'Lê Thu Trang', 'Nguyễn Minh Thư', 'Phạm Khánh Vy', 'Hoàng Yến Nhi', 'Đỗ Thanh Trúc', 'Võ Bảo Ngọc', 'Bùi Phương Anh', 'Ngô Thanh Thảo', 'Đinh Ngọc Ánh', 'Lý Mỹ Tâm', 'Trương Thu Hà', 'Huỳnh Kim Ngân', 'Mai Bảo Châu', 'Thủ quỹ Trại Cựu sinh viên'];
  var camps = Array.from({
    length: 15
  }, function (_, idx) {
    var s = String(idx + 1).padStart(2, '0');
    var th = CAMP_THEMES[idx];
    return {
      MaTrai: 'TT' + s,
      TenTrai: "Ti\u1EC3u tr\u1EA1i ".concat(s, " \u2013 ").concat(th[0]),
      ThayCoPhuTrach: teacherNames[idx],
      SVThucTap: "SVTT S\u01B0 ph\u1EA1m ".concat(s),
      BTCPhuTrach1: "\u0110/c BTC 1 \u2013 TT".concat(s),
      BTCPhuTrach2: idx % 2 === 0 ? "\u0110/c BTC 2 \u2013 TT".concat(s) : '',
      BTCPhuTrach3: '',
      TraiTruong: leaderNames[idx],
      SDTTraiTruong: '',
      TraiPho1: "Nguy\u1EC5n Thanh H\xE0 (".concat(s, ")"),
      TraiPho2: "L\xEA Qu\u1ED1c H\u01B0ng (".concat(s, ")"),
      TraiPho3: idx % 3 === 0 ? "Ph\u1EA1m Minh Kh\xF4i (".concat(s, ")") : '',
      ThuQuy: treasurerNames[idx],
      MaxNam: 20,
      MaxNu: 20,
      LinkZalo: "https://zalo.me/g/traixuan2027ktxhcmue".concat(s),
      MauAo: th[1],
      MaMauAo: th[2],
      GhiChu: th[3],
      DanTocBocTham: ''
    };
  });
  var students = [];
  var regs = [];
  var lichTrinh = getDraft2027ScheduleList(withDemoSample);
  var kinhPhi = [{
    ID: 'KP01',
    Nhom: 'I. CSVC, Trang trí & Kỹ thuật',
    NoiDung: 'Thuê âm thanh, ánh sáng sân khấu (2 ngày 30-31/12)',
    DVT: 'Gói',
    SoLuong: 1,
    DonGia: 7000000,
    DuTru: 7000000,
    ThucChi: withDemoSample ? 7000000 : 0,
    GhiChu: 'Chạy sân khấu & đêm giao thừa'
  }, {
    ID: 'KP02',
    Nhom: 'I. CSVC, Trang trí & Kỹ thuật',
    NoiDung: 'In Backdrop, băng rôn, standee, bảng tên 15 tiểu trại',
    DVT: 'Gói',
    SoLuong: 1,
    DonGia: 2500000,
    DuTru: 2500000,
    ThucChi: withDemoSample ? 2450000 : 0,
    GhiChu: 'Đã duyệt maket in'
  }, {
    ID: 'KP03',
    Nhom: 'I. CSVC, Trang trí & Kỹ thuật',
    NoiDung: 'Cờ lưu niệm trao cho 15 tiểu trại',
    DVT: 'Cái',
    SoLuong: 14,
    DonGia: 80000,
    DuTru: 1120000,
    ThucChi: withDemoSample ? 1120000 : 0,
    GhiChu: ''
  }, {
    ID: 'KP04',
    Nhom: 'I. CSVC, Trang trí & Kỹ thuật',
    NoiDung: 'Công tác lửa trại chào mừng năm mới 2027 (PCCC)',
    DVT: 'Bộ',
    SoLuong: 1,
    DonGia: 1500000,
    DuTru: 1500000,
    ThucChi: withDemoSample ? 1500000 : 0,
    GhiChu: 'Củi khô & bình PCCC dự phòng'
  }, {
    ID: 'KP05',
    Nhom: 'II. Vật tư & Hỗ trợ 15 tiểu trại',
    NoiDung: 'Hỗ trợ kinh phí dựng & trang trí 15 tiểu trại',
    DVT: 'Trại',
    SoLuong: 14,
    DonGia: 300000,
    DuTru: 4200000,
    ThucChi: withDemoSample ? 4200000 : 0,
    GhiChu: 'Ký nhận qua Trại trưởng'
  }, {
    ID: 'KP06',
    Nhom: 'II. Vật tư & Hỗ trợ 15 tiểu trại',
    NoiDung: 'Dụng cụ Trò chơi dân gian, liên hoàn, trò chơi lớn, Semaphore',
    DVT: 'Gói',
    SoLuong: 1,
    DonGia: 3000000,
    DuTru: 3000000,
    ThucChi: withDemoSample ? 2850000 : 0,
    GhiChu: ''
  }, {
    ID: 'KP07',
    Nhom: 'II. Vật tư & Hỗ trợ 15 tiểu trại',
    NoiDung: 'Vật tư thi Thư pháp, Trạng nguyên, Báo tường, Thiệp Xuân',
    DVT: 'Gói',
    SoLuong: 1,
    DonGia: 2000000,
    DuTru: 2000000,
    ThucChi: withDemoSample ? 1900000 : 0,
    GhiChu: ''
  }, {
    ID: 'KP08',
    Nhom: 'III. Cơ cấu giải thưởng',
    NoiDung: 'Giải thưởng các hạng mục thi đua (16 nội dung)',
    DVT: 'Gói',
    SoLuong: 1,
    DonGia: 12000000,
    DuTru: 12000000,
    ThucChi: 0,
    GhiChu: 'Trao đêm 31/12'
  }, {
    ID: 'KP09',
    Nhom: 'III. Cơ cấu giải thưởng',
    NoiDung: 'Giải Toàn đoàn Hội trại Xuân Đinh Mùi 2027',
    DVT: 'Gói',
    SoLuong: 1,
    DonGia: 3000000,
    DuTru: 3000000,
    ThucChi: 0,
    GhiChu: '1 Nhất, 1 Nhì, 1 Ba, 2 KK'
  }, {
    ID: 'KP10',
    Nhom: 'IV. Bồi dưỡng & Hậu cần',
    NoiDung: 'Bồi dưỡng Thường trực BTC, Thành viên BTC, CTV, BGK',
    DVT: 'Gói',
    SoLuong: 1,
    DonGia: 6500000,
    DuTru: 6500000,
    ThucChi: 0,
    GhiChu: 'Phục vụ 2 ngày 30-31/12'
  }, {
    ID: 'KP11',
    Nhom: 'IV. Bồi dưỡng & Hậu cần',
    NoiDung: 'Nước uống, trái cây đại biểu & hậu cần y tế',
    DVT: 'Gói',
    SoLuong: 1,
    DonGia: 2000000,
    DuTru: 2000000,
    ThucChi: withDemoSample ? 1600000 : 0,
    GhiChu: ''
  }, {
    ID: 'KP12',
    Nhom: 'V. Dự phòng phí (5%)',
    NoiDung: 'Chi phí phát sinh thực tế',
    DVT: 'Gói',
    SoLuong: 1,
    DonGia: 2240000,
    DuTru: 2240000,
    ThucChi: 0,
    GhiChu: 'Thực thanh thực chi'
  }];
  var phanCong = [{
    ID: 'PC01',
    TieuBan: 'Ban Chỉ đạo & Thường trực BTC',
    DauMoi: 'Ban Giám đốc KTX, Tổ QLSV',
    NhiemVu: 'Phê duyệt kế hoạch, kinh phí; phát biểu khai mạc và chúc mừng năm mới 2027 đêm 31/12.',
    ThoiHan: 'Xuyên suốt',
    TienDo: 80
  }, {
    ID: 'PC02',
    TieuBan: 'Tiểu ban Nội dung & Chuyên môn',
    DauMoi: 'Thành viên BTC + Ban Tự quản',
    NhiemVu: 'Thu báo tường tối 30/12; điều hành thi Trạng nguyên, Thư pháp, Thiệp Xuân, Logo, Bài cảm nhận; tổng hợp điểm.',
    ThoiHan: 'Trước 28/12',
    TienDo: 70
  }, {
    ID: 'PC03',
    TieuBan: 'Tiểu ban Sân khấu – Kỹ thuật',
    DauMoi: 'Kỹ thuật KTX + CTV',
    NhiemVu: 'Chạy sân khấu tối 30/12 (Trang phục dân tộc, Hóa trang, Khai mạc); vận hành âm thanh ánh sáng 31/12.',
    ThoiHan: '30-31/12',
    TienDo: 60
  }, {
    ID: 'PC04',
    TieuBan: 'Tiểu ban Trò chơi & Hoạt náo',
    DauMoi: 'Thành viên BTC + CTV',
    NhiemVu: 'Điều phối Trò chơi liên hoàn, Trò chơi dân gian, Trò chơi lớn, Semaphore, Dân vũ và Lửa trại đêm 31/12.',
    ThoiHan: '31/12',
    TienDo: 65
  }, {
    ID: 'PC05',
    TieuBan: 'Tiểu ban Hậu cần – Tài chính',
    DauMoi: 'Tổ QLSV + Hậu cần BTQ',
    NhiemVu: 'Cấp kinh phí hỗ trợ 15 tiểu trại, mua vật tư, nước uống, quà thưởng và thanh quyết toán.',
    ThoiHan: 'Trước 29/12',
    TienDo: 75
  }, {
    ID: 'PC06',
    TieuBan: 'Tiểu ban An ninh – PCCC – Y tế',
    DauMoi: 'Bảo vệ KTX + Thành viên BTC',
    NhiemVu: 'Phân khu dựng trại tối 30/12; trực PCCC suốt đêm lửa trại 31/12; quản lý an ninh & vệ sinh.',
    ThoiHan: '30-31/12',
    TienDo: 60
  }, {
    ID: 'PC07',
    TieuBan: 'Ban Phụ trách 15 Tiểu trại',
    DauMoi: 'Trại trưởng, 2 Trại phó, BTC, Thầy/Cô, SVTT',
    NhiemVu: 'Quản lý quân số, dựng trại, chuẩn bị đủ 16 nội dung thi đua và giữ gìn kỷ luật của tiểu trại.',
    ThoiHan: 'Xuyên suốt',
    TienDo: 70
  }];
  var cauHinhMonThi = getDraft2027MonThiList();
  var lvPool = ['NHAT', 'NHI', 'BA', 'KK', 'KK', 'THAM_GIA', 'THAM_GIA', 'THAM_GIA', 'THAM_GIA', 'THAM_GIA', 'THAM_GIA', 'THAM_GIA', 'THAM_GIA', 'THAM_GIA'];
  var diemToanDoan = Array.from({
    length: 15
  }, function (_, idx) {
    var ma = 'TT' + String(idx + 1).padStart(2, '0');
    var row = {
      MaTrai: ma,
      QT_TratTu: withDemoSample ? 20 - idx % 3 * 2 : 0,
      QT_DiemCong: withDemoSample ? idx % 4 === 0 ? 15 : 10 : 0,
      QT_DiemTru: withDemoSample ? idx === 11 ? 5 : 0 : 0,
      QT_HoTroSe: withDemoSample ? 15 : 0,
      QT_KichLua: withDemoSample ? 20 - idx % 4 : 0,
      QT_VanNgheKM: withDemoSample ? idx < 6 ? 15 : 10 : 0,
      QT_DungTrai: withDemoSample ? 25 - idx % 5 : 0,
      TH_TDDNVN: withDemoSample ? 20 - idx % 3 : 0,
      TH_THSe: withDemoSample ? 20 : 0,
      TH_TDSemaphore: withDemoSample ? 20 - idx % 4 : 0,
      TT_L1: withDemoSample ? 30 - idx % 5 * 2 : 0,
      TT_L2: withDemoSample ? 30 - idx % 4 * 2 : 0,
      GhiChu: ''
    };
    cauHinhMonThi.forEach(function (m, mIdx) {
      row[m.MaMon] = withDemoSample ? lvPool[(idx + mIdx * 3) % 14] : 'KHONG';
    });
    return row;
  });
  var diemThi = Array.from({
    length: 15
  }, function (_, idx) {
    var ma = 'TT' + String(idx + 1).padStart(2, '0');
    var r = {
      MaTrai: ma,
      D_KyLuat: 0,
      GhiChuKL: ''
    };
    BGK_16_COLS.forEach(function (c, cIdx) {
      r[c.k] = withDemoSample ? 94 - (idx * 3 + cIdx * 5) % 18 : 0;
    });
    return r;
  });
  var bocTham = Array.from({
    length: 15
  }, function (_, idx) {
    return {
      MaTrai: 'TT' + String(idx + 1).padStart(2, '0'),
      Dot1_KetQua: withDemoSample ? 'Số ' + String(idx * 4 % 15 + 1).padStart(2, '0') : '',
      Dot1_GhiChu: withDemoSample ? 'Thứ tự Áo dài / Trang phục DT' : '',
      Dot2_KetQua: withDemoSample ? 'Số ' + String((idx * 7 + 2) % 15 + 1).padStart(2, '0') : '',
      Dot2_GhiChu: withDemoSample ? 'Thứ tự Hóa trang Xuân' : '',
      Dot3_KetQua: withDemoSample ? 'Số ' + String((idx * 8 + 4) % 15 + 1).padStart(2, '0') : '',
      Dot3_GhiChu: withDemoSample ? 'Hạt giống Kéo co' : '',
      CapNhatLuc: withDemoSample ? '02/12/2026 16:00' : '',
      NguoiCapNhat: withDemoSample ? 'Thường trực BTC' : ''
    };
  });
  var keoCo = [];
  var danhGiaThiDua = [];
  var attendance = {};
  var mailLogs = [];
  return {
    config: config,
    permMatrix: permMatrix,
    users: users,
    camps: camps,
    students: students,
    regs: regs,
    lichTrinh: lichTrinh,
    kinhPhi: kinhPhi,
    phanCong: phanCong,
    cauHinhMonThi: cauHinhMonThi,
    diemToanDoan: diemToanDoan,
    diemThi: diemThi,
    bocTham: bocTham,
    keoCo: keoCo,
    danhGiaThiDua: danhGiaThiDua,
    attendance: attendance,
    mailLogs: mailLogs
  };
}
var DB = null;
var APP = {
  activeTab: 'dashboard',
  campsViewMode: 'staff',
  scoringSubTab: 'quatrinh',
  shirtDrawSub: 'shirt',
  keoCoSub: 'weigh',
  checkinSub: 'attendance',
  evalGroup: 'TS_XUAT_SAC',
  studentsSub: 'reg',
  currentNd30Doc: 'kehoach',
  user: null,
  otpPending: {
    email: '',
    code: '',
    expiresAt: 0
  },
  syncLeft: 300,
  quotaPollLeft: 60,
  mailQuota: -1,
  mailQuotaTime: '',
  expandFullTable: {},
  charts: {
    scores: null,
    gender: null,
    budget: null
  }
};
function loadDbFromStorage() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.camps) && parsed.camps.length >= 14) {
        return autoApplyDraftProgram2027(parsed, false);
      }
    }
  } catch (e) {}
  return buildInitialDatabase(true);
}
var GAS_SAVE_TIMER = null;
function isGasRuntime() {
  if (typeof window !== 'undefined' && window.__NATIVE_GAS_RUNTIME__) return true;
  if (typeof window !== 'undefined' && typeof window.hasConfiguredExternalGasApi === 'function') {
    return window.hasConfiguredExternalGasApi();
  }
  return typeof google !== 'undefined' && google && google.script && google.script.run;
}
var PENDING_EXPLICIT_CAMP_SAVE = false;
function buildClientUserContext(userOverride) {
  var u = userOverride || APP.user;
  if (!u) return { role: 'admin', maTrai: 'ALL' };
  var al = getAllowedCampsForUser(u);
  return {
    role: u.role || 'trai_sinh',
    isStudent: !!isCamperRoleUser(u),
    username: u.username || '',
    fullName: u.fullName || '',
    maTrai: u.maTrai || '',
    email: u.email || '',
    mssv: u.mssv || (u.studentInfo && u.studentInfo.MSSV) || '',
    allowedCamps: Array.isArray(al) ? al : null
  };
}
function recordDeletedAttendanceKey(k) {
  if (!k) return;
  if (!Array.isArray(APP.pendingDeletedAttKeys)) APP.pendingDeletedAttKeys = [];
  if (APP.pendingDeletedAttKeys.indexOf(k) === -1) APP.pendingDeletedAttKeys.push(k);
}
function persistDb(opts) {
  if (opts && opts.saveCamps && isAdminUser()) {
    PENDING_EXPLICIT_CAMP_SAVE = true;
  }
  try {
    if (!isGasRuntime()) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DB));
    }
  } catch (e) {}
  if (isGasRuntime()) {
    if (!APP.gasDbLoaded) return;
    if (isCamperRoleUser()) return;
    if (GAS_SAVE_TIMER) clearTimeout(GAS_SAVE_TIMER);
    GAS_SAVE_TIMER = setTimeout(function () {
      var explicitCamps = PENDING_EXPLICIT_CAMP_SAVE && isAdminUser();
      PENDING_EXPLICIT_CAMP_SAVE = false;
      var deletedAtt = Array.isArray(APP.pendingDeletedAttKeys) ? APP.pendingDeletedAttKeys.slice() : [];
      APP.pendingDeletedAttKeys = [];
      var dirtyKeys = getModifiedDbKeysSinceSync(DB).filter(function (k) {
        return k !== 'camps' || explicitCamps;
      });
      if (!dirtyKeys.length && !deletedAtt.length) return;
      if (deletedAtt.length && dirtyKeys.indexOf('attendance') === -1) dirtyKeys.push('attendance');
      try {
        var payload = {
          _dirtyKeys: dirtyKeys,
          _saveCampsExplicit: explicitCamps,
          _isScopedPayload: !!(DB && DB._isScopedPayload),
          _deletedAttKeys: deletedAtt,
          _userCtx: buildClientUserContext()
        };
        dirtyKeys.forEach(function (k) {
          payload[k] = DB[k];
        });
        dirtyKeys.forEach(function (k) {
          if (!APP.serverSheetSnapshots) APP.serverSheetSnapshots = {};
          try {
            APP.serverSheetSnapshots[k] = JSON.stringify(DB[k]);
          } catch (e) {}
        });
        google.script.run.withSuccessHandler(function (res) {
          if (res && (res.mailQuota !== undefined || res.quotaRemaining !== undefined)) {
            updateAllMailQuotaBadges(res.mailQuota !== undefined ? res.mailQuota : res.quotaRemaining);
          }
          if (res && res.db) {
            applyLoadedGasDb({
              db: res.db,
              mailQuota: res.quotaRemaining
            });
            renderCurrentAndGlobal();
          }
        }).withFailureHandler(function () {}).saveFullWebAppDb(JSON.stringify(payload));
      } catch (e) {}
    }, 550);
  }
}
function nowVNStr() {
  var d = new Date();
  var p = function p(n) {
    return String(n).padStart(2, '0');
  };
  return "".concat(p(d.getDate()), "/").concat(p(d.getMonth() + 1), "/").concat(d.getFullYear(), " ").concat(p(d.getHours()), ":").concat(p(d.getMinutes()));
}
function esc(s) {
  return String(s == null ? '' : s).split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;').split('"').join('&quot;').split("'").join('&#39;');
}
function fmtMoney(n) {
  return (Number(n) || 0).toLocaleString('vi-VN');
}
function getShirtSizes() {
  return String(DB.config.DanhSachSizeAo || 'S,M,L,XL,XXL').split(',').map(function (x) {
    return x.trim().toUpperCase();
  }).filter(Boolean);
}
function isAdminUser(userOverride) {
  var u = userOverride || APP.user;
  return !!(u && u.role === 'admin');
}
function isStandingBtcUser(userOverride) {
  var u = userOverride || APP.user;
  return !!(u && u.role === 'thuong_truc_btc');
}
function hasAdminEquivalentAccess(userOverride) {
  var u = userOverride || APP.user;
  return !!(u && (u.role === 'admin' || u.role === 'thuong_truc_btc'));
}
function isCamperRoleUser(userOverride) {
  var u = userOverride || APP.user;
  return !!(u && (u.role === 'trai_sinh' || u.isStudent));
}
function isBtcMemberRole(userOverride) {
  var u = userOverride || APP.user;
  if (!u || isCamperRoleUser(u)) return false;
  return u.role === 'thanh_vien_btc' || u.role === 'thuong_truc_btc';
}
function canAccessCampPortalTab(userOverride) {
  var u = userOverride || APP.user;
  if (!u) return false;
  return u.role === 'admin' || isCamperRoleUser(u);
}
function canAccessOrgTab(userOverride) {
  var u = userOverride || APP.user;
  if (!u || isCamperRoleUser(u)) return false;
  return u.role === 'admin' || isBtcMemberRole(u);
}
function canViewBtcBudget(userOverride) {
  var u = userOverride || APP.user;
  if (!u) return false;
  return u.role === 'admin' || u.role === 'thuong_truc_btc';
}
function canUseOrgPrint(userOverride) {
  var u = userOverride || APP.user;
  if (!u) return false;
  return u.role === 'admin' || u.role === 'thuong_truc_btc';
}
function canViewAllCampersInStudentsTab(userOverride) {
  var u = userOverride || APP.user;
  if (!u || isCamperRoleUser(u)) return false;
  return u.role === 'admin' || u.role === 'thuong_truc_btc' || u.role === 'thanh_vien_btc';
}
function canEditStudentsModule(userOverride) {
  var u = userOverride || APP.user;
  return !!(u && u.role === 'admin');
}
function canSyncDsdkCampList(userOverride) {
  var u = userOverride || APP.user;
  return !!(u && u.role === 'admin');
}
function canSaveKeoCoRulesPerm(userOverride) {
  var u = userOverride || APP.user;
  return !!(u && u.role === 'admin');
}
function canManageKeoCoRoster(userOverride) {
  var u = userOverride || APP.user;
  if (!u || isCamperRoleUser(u)) return false;
  return u.role === 'admin' || u.role === 'thuong_truc_btc' || u.role === 'thanh_vien_btc' || u.role === 'trai_truong' || u.role === 'trai_pho';
}
function canSaveKeoCoWeights(userOverride) {
  var u = userOverride || APP.user;
  if (!u || isCamperRoleUser(u)) return false;
  if (u.role === 'trai_truong' || u.role === 'trai_pho') return false;
  return u.role === 'admin' || u.role === 'thuong_truc_btc' || u.role === 'thanh_vien_btc' || u.role === 'ctv';
}
function canExportAll15CampsExcel(userOverride) {
  var u = userOverride || APP.user;
  if (!u || isCamperRoleUser(u)) return false;
  if (u.role === 'thanh_vien_btc' || u.role === 'trai_truong' || u.role === 'trai_pho') return false;
  return u.role === 'admin' || u.role === 'thuong_truc_btc';
}
function canEditTeamScoring(userOverride) {
  var u = userOverride || APP.user;
  return !!(u && u.role === 'admin');
}
function canEditIndividualEvaluation() {
  return false;
}
function canAccessCampsCourtyardMap(userOverride) {
  var u = userOverride || APP.user;
  return !!(u && u.role === 'admin');
}
function canEditCampStaffing(userOverride) {
  var u = userOverride || APP.user;
  return !!(u && u.role === 'admin');
}
function shouldHideCampStaffSummaryCards(userOverride) {
  var u = userOverride || APP.user;
  if (!u) return false;
  return u.role === 'thanh_vien_btc' || u.role === 'trai_truong' || u.role === 'trai_pho' || isCamperRoleUser(u);
}
function shouldHideInternalDashboardKpis(userOverride) {
  var u = userOverride || APP.user;
  if (!u) return false;
  return isCamperRoleUser(u) || u.role === 'trai_truong' || u.role === 'trai_pho';
}
function canSendShirtSizeMail(userOverride) {
  var u = userOverride || APP.user;
  if (!u || isCamperRoleUser(u)) return false;
  return u.role === 'admin' || u.role === 'thuong_truc_btc' || u.role === 'thanh_vien_btc';
}
function canSendWholeCampMeetingMail(userOverride) {
  var u = userOverride || APP.user;
  if (!u || isCamperRoleUser(u)) return false;
  return u.role === 'admin' || u.role === 'thuong_truc_btc';
}
function canSendSubCampMeetingMail(userOverride) {
  var u = userOverride || APP.user;
  if (!u || isCamperRoleUser(u)) return false;
  return u.role === 'admin' || u.role === 'thuong_truc_btc' || u.role === 'thanh_vien_btc' || u.role === 'trai_truong';
}
function getMailScopedCampsInfo(userOverride) {
  var u = userOverride || APP.user;
  var allCamps = (DB && Array.isArray(DB.camps)) ? DB.camps : [];
  if (!u || isCamperRoleUser(u)) {
    return { isGlobal: false, codes: [], camps: [] };
  }
  if (u.role === 'admin' || u.role === 'thuong_truc_btc') {
    return {
      isGlobal: true,
      codes: allCamps.map(function (c) { return c.MaTrai; }),
      camps: allCamps
    };
  }
  var al = getAllowedCampsForUser(u) || [];
  var setMap = {};
  al.forEach(function (mc) { setMap[mc] = true; });
  var scopedList = allCamps.filter(function (c) { return !!setMap[c.MaTrai]; });
  return {
    isGlobal: false,
    codes: al,
    camps: scopedList
  };
}
function getUserPerms() {
  var u = APP.user;
  if (!u) return {};
  if (u.role === 'admin') {
    var all = {};
    PERM_KEYS.forEach(function (k) {
      return all[k] = true;
    });
    return all;
  }
  var row = DB.permMatrix.find(function (r) {
    return r.RoleCode === u.role;
  }) || {};
  var p = {};
  PERM_KEYS.forEach(function (k) {
    return p[k] = !!row[k];
  });
  if (u.role === 'trai_pho') {
    var ttBase = DB.permMatrix.find(function (r) {
      return r.RoleCode === 'trai_truong';
    }) || {};
    PERM_KEYS.forEach(function (k) {
      if (ttBase[k] !== undefined) p[k] = !!ttBase[k];
    });
    p.view_dashboard = true;
    p.edit_own_camp = true;
  }
  if (u.role === 'trai_truong') {
    p.view_dashboard = true;
    p.edit_own_camp = true;
  }
  if (u.role === 'thuong_truc_btc') {
    p.view_dashboard = true;
    p.edit_schedule = true;
    p.manage_camps = false;
    p.edit_own_camp = false;
    p.input_scores = false;
    p.view_budget = true;
    p.edit_budget = false;
    p.manage_tasks = true;
    p.manage_students = false;
    p.print_nd30 = true;
  }
  if (u.role === 'thanh_vien_btc') {
    var ttRow = DB.permMatrix.find(function (r) {
      return r.RoleCode === 'trai_truong';
    }) || {};
    PERM_KEYS.forEach(function (k) {
      if (ttRow[k]) p[k] = true;
    });
    p.view_dashboard = true;
    p.edit_own_camp = true;
    p.manage_tasks = true;
    p.manage_students = false;
  }
  if (!canAccessOrgTab(u)) {
    p.manage_tasks = false;
  }
  if (u.role !== 'admin') {
    p.manage_camps = false;
    p.manage_students = false;
    p.input_scores = false;
    p.edit_budget = false;
    p.manage_users = false;
    if (!canViewBtcBudget(u)) p.view_budget = false;
    if (!canUseOrgPrint(u)) p.print_nd30 = false;
  }
  return p;
}
function normalizeCampCodeClient(rawVal) {
  var s = String(rawVal == null ? '' : rawVal).trim();
  if (!s) return '';
  var up = s.toUpperCase();
  var mTt = up.match(/TT\s*0*(\d{1,2})\b/);
  if (mTt) {
    var n = parseInt(mTt[1], 10);
    if (n >= 1 && n <= 15) return 'TT' + (n < 10 ? '0' + n : String(n));
  }
  var low = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  if (low.indexOf('cuu sinh vien') !== -1 || low.indexOf('cuu sv') !== -1) return 'TT15';
  if (s.replace(/[^0-9]/g, '').length >= 6) return '';
  var mNum = low.match(/^(?:tieu trai\s*|trai\s*)?0*(\d{1,2})(?:\s*[-–:]|\s+|$)/);
  if (mNum) {
    var n2 = parseInt(mNum[1], 10);
    if (n2 >= 1 && n2 <= 15) return 'TT' + (n2 < 10 ? '0' + n2 : String(n2));
  }
  for (var i = 0; i < CAMP_THEMES.length; i++) {
    var fl = CAMP_THEMES[i][0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
    if (fl && low.indexOf(fl) !== -1) {
      var idx1 = i + 1;
      return 'TT' + (idx1 < 10 ? '0' + idx1 : String(idx1));
    }
  }
  return '';
}
function getAllowedCampsForUser(userOverride) {
  var u = userOverride || APP.user;
  if (!u) return [];
  if (u.role === 'admin' || u.role === 'thuong_truc_btc') return null;
  if (isCamperRoleUser(u)) {
    var sv = u === APP.user ? getActivePortalStudent() : u.studentInfo || null;
    var mk = normMssvClient(sv && sv.MSSV || u.mssv || u.username || '');
    var em = String(sv && sv.Email || u.email || (String(u.username || '').indexOf('@') !== -1 ? u.username : '') || '').trim().toLowerCase();
    var myReg = DB && Array.isArray(DB.regs) ? DB.regs.find(function (r) {
      return mk && normMssvClient(r.MSSV) === mk || em && String(r.Email || '').toLowerCase() === em;
    }) : null;
    var rawUserCamp = u.maTrai && String(u.maTrai).toUpperCase() !== 'ALL' ? u.maTrai : '';
    var mc = normalizeCampCodeClient(myReg && myReg.MaTrai || rawUserCamp || '');
    return mc ? [mc] : [];
  }
  var rawMa = String(u.maTrai || '').trim();
  var isAllFlag = !rawMa || rawMa.toUpperCase() === 'ALL';
  if ((u.role === 'thuong_truc_btc' || u.role === 'ctv') && isAllFlag) {
    return null;
  }
  var allowed = [];
  var addCamp = function addCamp(code) {
    var c = normalizeCampCodeClient(code);
    if (c && allowed.indexOf(c) === -1) allowed.push(c);
  };
  if (rawMa && !isAllFlag) {
    rawMa.split(/[,;|\s]+/).forEach(function (part) {
      return addCamp(part);
    });
  }
  if (DB && Array.isArray(DB.camps)) {
    var _sv = u.email && Array.isArray(DB.students) ? DB.students.find(function (s) {
      return String(s.Email || '').toLowerCase() === String(u.email || '').toLowerCase();
    }) : null;
    var normText = function normText(s) {
      return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
    };
    var myMssv = normMssvClient(_sv && _sv.MSSV || u.mssv || u.username || '');
    var myName = normText(String(u.fullName || '').replace(/\([^)]*\)/g, ''));
    DB.camps.forEach(function (c) {
      var slots = [c.BTCPhuTrach1, c.BTCPhuTrach2, c.BTCPhuTrach3, c.TraiTruong, c.TraiPho1, c.TraiPho2, c.TraiPho3, c.ThuQuy, c.SVThucTap, c.ThayCoPhuTrach];
      for (var i = 0; i < slots.length; i++) {
        var val = String(slots[i] || '').trim();
        if (!val) continue;
        if (myMssv && myMssv.length >= 5 && val.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().indexOf(myMssv) !== -1) {
          addCamp(c.MaTrai);
          break;
        }
        var normSlot = normText(val.replace(/\([^)]*\)/g, ''));
        if (myName && myName.length >= 4 && normSlot && (normSlot === myName || normSlot.indexOf(myName) !== -1)) {
          addCamp(c.MaTrai);
          break;
        }
      }
    });
  }
  return allowed;
}
function isGlobalViewer() {
  return getAllowedCampsForUser() === null && !!(APP.user && (APP.user.role === 'admin' || APP.user.role === 'thuong_truc_btc'));
}
function isScopedStaff() {
  var u = APP.user;
  if (!u || isCamperRoleUser(u)) return false;
  if (u.role === 'thanh_vien_btc' || u.role === 'trai_truong' || u.role === 'trai_pho') return true;
  var al = getAllowedCampsForUser(u);
  return Array.isArray(al);
}
function canUserViewCamp(maTrai) {
  var al = getAllowedCampsForUser();
  if (al === null) return true;
  return al.indexOf(maTrai) !== -1;
}
function getVisibleCampsList() {
  if (!DB || !Array.isArray(DB.camps)) return [];
  var al = getAllowedCampsForUser();
  if (al === null) return DB.camps;
  return DB.camps.filter(function (c) {
    return al.indexOf(c.MaTrai) !== -1;
  });
}
function getCampStatsMap() {
  var map = {};
  DB.camps.forEach(function (c) {
    map[c.MaTrai] = {
      nam: 0,
      nu: 0,
      total: 0
    };
  });
  if (DB._isScopedPayload && DB.campStats && !DB._hasAllRegs) {
    DB.camps.forEach(function (c) {
      var st = DB.campStats[c.MaTrai];
      if (st) {
        map[c.MaTrai] = {
          nam: Number(st.nam) || 0,
          nu: Number(st.nu) || 0,
          total: Number(st.total) || 0
        };
      }
    });
    if (!isCamperRoleUser() && Array.isArray(DB._scopedCamps) && DB._scopedCamps.length > 0) {
      var scopedSet = {};
      DB._scopedCamps.forEach(function (mc) { scopedSet[mc] = true; });
      DB._scopedCamps.forEach(function (mc) {
        if (map[mc]) map[mc] = { nam: 0, nu: 0, total: 0 };
      });
      DB.regs.forEach(function (r) {
        if (!scopedSet[r.MaTrai] || !map[r.MaTrai]) return;
        map[r.MaTrai].total++;
        if (r.GioiTinh === 'Nam') map[r.MaTrai].nam++;else if (r.GioiTinh === 'Nữ') map[r.MaTrai].nu++;
      });
    }
    return map;
  }
  DB.regs.forEach(function (r) {
    if (!map[r.MaTrai]) return;
    map[r.MaTrai].total++;
    if (r.GioiTinh === 'Nam') map[r.MaTrai].nam++;else if (r.GioiTinh === 'Nữ') map[r.MaTrai].nu++;
  });
  return map;
}
function showToast(msg) {
  var type = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 'success';
  var host = document.getElementById('toastHost');
  if (!host) return;
  var el = document.createElement('div');
  var colors = type === 'error' ? 'bg-red-800 text-white border-red-600' : type === 'info' ? 'bg-slate-800 text-white border-slate-600' : 'bg-emerald-700 text-white border-emerald-500';
  el.className = "".concat(colors, " border px-4 py-3 rounded-2xl shadow-xl text-xs font-semibold flex items-start justify-between gap-3 transition-all duration-200");
  el.innerHTML = "<span class=\"leading-relaxed\">".concat(esc(msg), "<\/span><button type=\"button\" class=\"opacity-80 hover:opacity-100 font-bold\">\u2715<\/button>");
  el.querySelector('button').addEventListener('click', function () {
    return el.remove();
  });
  host.appendChild(el);
  setTimeout(function () {
    if (el.parentNode) el.remove();
  }, 4000);
}
function openModal(title, bodyHtml, footerHtml) {
  var maxWidthClass = arguments.length > 3 && arguments[3] !== undefined ? arguments[3] : 'max-w-xl';
  var bd = document.getElementById('modalBackdrop');
  var dlg = document.getElementById('modalDialog');
  dlg.className = "bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-stone-200 w-full ".concat(maxWidthClass, " max-h-[92dvh] flex flex-col overflow-hidden sm:my-auto");
  document.getElementById('modalTitle').innerText = title;
  document.getElementById('modalBody').innerHTML = bodyHtml;
  document.getElementById('modalFooter').innerHTML = footerHtml || "<button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 text-xs font-bold\">\u0110\xF3ng<\/button>";
  bd.classList.remove('hidden');
  bd.classList.add('flex');
  refreshIcons();
}
function closeModal() {
  var bd = document.getElementById('modalBackdrop');
  bd.classList.add('hidden');
  bd.classList.remove('flex');
}
var CONFIRM_CALLBACK = null;
function askActionConfirm(title, message, confirmText, onConfirmFn) {
  CONFIRM_CALLBACK = onConfirmFn;
  openModal(title, "<div class=\"text-sm text-slate-700 leading-relaxed py-1\">".concat(message, "<\/div>"), "<button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 text-xs font-bold\">H\u1EE7y b\u1ECF<\/button>\n     <button type=\"button\" onclick=\"runConfirmedAction()\" class=\"px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold\">".concat(esc(confirmText || 'Xác nhận thực hiện'), "<\/button>"), 'max-w-md');
}
function runConfirmedAction() {
  var fn = CONFIRM_CALLBACK;
  CONFIRM_CALLBACK = null;
  closeModal();
  if (typeof fn === 'function') fn();
}
var _SEARCH_DEBOUNCE_MAP = {};
function debouncedUiSearch(key, fn, delayMs) {
  var wait = typeof delayMs === 'number' ? delayMs : 150;
  if (_SEARCH_DEBOUNCE_MAP[key]) clearTimeout(_SEARCH_DEBOUNCE_MAP[key]);
  _SEARCH_DEBOUNCE_MAP[key] = setTimeout(function () {
    _SEARCH_DEBOUNCE_MAP[key] = 0;
    if (typeof fn === 'function') fn();
  }, wait);
}
window.debouncedUiSearch = debouncedUiSearch;

function syncMobileTableModeUi() {
  var forcedTbl = document.body.classList.contains('force-mobile-table');
  var btn = document.getElementById('btnToggleMobTableMode');
  if (btn) {
    btn.innerText = forcedTbl ? '📋 Dạng bảng ngang' : '📱 Dạng thẻ gọn';
  }
}
function toggleMobileTableMode() {
  var nextForce = !document.body.classList.contains('force-mobile-table');
  document.body.classList.toggle('force-mobile-table', nextForce);
  try {
    localStorage.setItem('HCMUE_TX2027_MOB_TBL_MODE', nextForce ? 'table' : 'card');
  } catch (e) {}
  syncMobileTableModeUi();
  showToast(nextForce ? 'Đã chuyển sang chế độ Bảng cuộn ngang trên điện thoại.' : 'Đã chuyển sang chế độ Thẻ di động gọn dễ chạm.', 'info');
}
window.toggleMobileTableMode = toggleMobileTableMode;

var _ICON_RAF_ID = 0;
function refreshIcons() {
  if (_ICON_RAF_ID) return;
  var runCreate = function runCreate() {
    _ICON_RAF_ID = 0;
    if (!document.querySelector('i[data-lucide]')) return;
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  };
  if (typeof window.requestAnimationFrame === 'function') {
    _ICON_RAF_ID = window.requestAnimationFrame(runCreate);
  } else {
    runCreate();
  }
}
// ============================================================================
// V6.8: QUẢN LÝ PHIÊN ĐĂNG NHẬP DÀI HẠN 30 NGÀY & KHÔI PHỤC TỨC THÌ KHI NHẤN F5
// ============================================================================
var AUTH_SESSION_STORAGE_KEY = 'HCMUE_TX2027_AUTH_SESSION_V68';
var AUTH_DB_CACHE_KEY = 'HCMUE_TX2027_CACHED_DB_V68';
var AUTH_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 ngày (tự động gia hạn trượt mỗi lần mở app / F5)
var SESSION_RESUME_INFLIGHT = false;

function buildSessionUserKey_(u) {
  if (!u) return '';
  return [
    String(u.role || '').trim().toLowerCase(),
    String(u.username || u.email || u.mssv || '').trim().toLowerCase()
  ].join('|');
}

function getRememberPreferenceFromDom_(userObj, opts) {
  if (opts && opts.keepStorageMode) {
    try {
      if (localStorage.getItem(AUTH_SESSION_STORAGE_KEY)) return true;
      if (sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)) return false;
    } catch (e) {}
    return true;
  }
  if (opts && typeof opts.persistent === 'boolean') return opts.persistent;
  var modalChk = document.getElementById('chkRememberModalSession');
  var modalBox = document.getElementById('commonModal');
  if (modalChk && modalBox && !modalBox.classList.contains('hidden')) {
    return !!modalChk.checked;
  }
  var isStd = isCamperRoleUser(userObj);
  var gateChk = document.getElementById(isStd ? 'chkRememberStdSession' : 'chkRememberStaffSession');
  if (gateChk) return !!gateChk.checked;
  return true;
}

function savePersistedAuthSession_(userObj, opts) {
  if (!userObj) return;
  try {
    var now = Date.now();
    var persistent = getRememberPreferenceFromDom_(userObj, opts);
    var existingRaw = null;
    try { existingRaw = sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY) || localStorage.getItem(AUTH_SESSION_STORAGE_KEY); } catch (e0) {}
    var existing = null;
    if (existingRaw) {
      try { existing = JSON.parse(existingRaw); } catch (e1) {}
    }
    var prevToken = (existing && existing.user && buildSessionUserKey_(existing.user) === buildSessionUserKey_(userObj))
      ? (existing.sessionToken || (existing.user && existing.user.sessionToken) || '')
      : '';
    var token = String(userObj.sessionToken || (opts && opts.sessionToken) || prevToken || '');
    if (token) userObj.sessionToken = token;

    var record = {
      version: 'V68',
      user: userObj,
      sessionToken: token,
      activeTab: String((opts && opts.activeTab) || APP.activeTab || (isCamperRoleUser(userObj) ? 'portal' : 'dashboard')),
      campSpecsSub: APP.campSpecsSub || 'shirt',
      rewardsPillar: APP.rewardsPillar || 'team',
      orgSubTab: APP.orgSubTab || 'budget',
      persistent: persistent,
      savedAt: (existing && existing.savedAt && buildSessionUserKey_(existing.user) === buildSessionUserKey_(userObj)) ? existing.savedAt : now,
      lastActiveAt: now,
      expiresAt: now + AUTH_SESSION_TTL_MS
    };
    var serialized = JSON.stringify(record);
    // Luôn lưu trong sessionStorage để nhấn F5 / Ctrl+R tuyệt đối không bao giờ bị văng phiên
    try { sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, serialized); } catch (e2) {}
    if (persistent) {
      try { localStorage.setItem(AUTH_SESSION_STORAGE_KEY, serialized); } catch (e3) {}
    } else {
      try { localStorage.removeItem(AUTH_SESSION_STORAGE_KEY); } catch (e4) {}
    }
  } catch (err) {}
}

function updatePersistedSessionTab_() {
  if (!APP.user) return;
  savePersistedAuthSession_(APP.user, {
    keepStorageMode: true,
    activeTab: APP.activeTab
  });
}

function loadPersistedAuthSession_() {
  var raw = null;
  var fromLocal = false;
  try { raw = sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY); } catch (e1) {}
  if (!raw) {
    try {
      raw = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
      fromLocal = !!raw;
    } catch (e2) {}
  }
  if (!raw) return null;
  try {
    var parsed = JSON.parse(raw);
    if (!parsed || !parsed.user || (!parsed.user.username && !parsed.user.email)) {
      clearPersistedAuthSession_();
      return null;
    }
    var now = Date.now();
    if (parsed.expiresAt && Number(parsed.expiresAt) <= now) {
      clearPersistedAuthSession_();
      return null;
    }
    if (parsed.sessionToken && !parsed.user.sessionToken) {
      parsed.user.sessionToken = parsed.sessionToken;
    }
    // Tự động gia hạn trượt thêm 30 ngày mới mỗi khi người dùng đang sử dụng / nhấn F5
    parsed.lastActiveAt = now;
    parsed.expiresAt = now + AUTH_SESSION_TTL_MS;
    var refreshed = JSON.stringify(parsed);
    try { sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, refreshed); } catch (e3) {}
    if (parsed.persistent !== false || fromLocal) {
      try { localStorage.setItem(AUTH_SESSION_STORAGE_KEY, refreshed); } catch (e4) {}
    }
    return parsed;
  } catch (err) {
    clearPersistedAuthSession_();
    return null;
  }
}

function clearPersistedAuthSession_() {
  try { document.documentElement.classList.remove('tx-has-saved-session'); } catch (e0) {}
  try { sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY); } catch (e1) {}
  try { localStorage.removeItem(AUTH_SESSION_STORAGE_KEY); } catch (e2) {}
  try { sessionStorage.removeItem(AUTH_DB_CACHE_KEY); } catch (e3) {}
  try { localStorage.removeItem(AUTH_DB_CACHE_KEY); } catch (e4) {}
}

function saveCachedScopedDb_(dbObj, userObj, quotaVal) {
  if (!dbObj || !userObj || !Array.isArray(dbObj.camps) || !dbObj.camps.length) return;
  try {
    var ownerKey = buildSessionUserKey_(userObj);
    if (!ownerKey) return;
    var pkg = JSON.stringify({
      version: 'V68',
      ownerKey: ownerKey,
      savedAt: Date.now(),
      mailQuota: typeof quotaVal === 'number' ? quotaVal : APP.mailQuota,
      db: dbObj
    });
    // Giới hạn an toàn ~4.2MB để không chạm trần localStorage 5MB của trình duyệt
    if (pkg.length <= 4200000) {
      var isPersistent = true;
      try { isPersistent = !!localStorage.getItem(AUTH_SESSION_STORAGE_KEY); } catch (e0) {}
      try { sessionStorage.setItem(AUTH_DB_CACHE_KEY, pkg); } catch (e1) {}
      if (isPersistent) {
        try { localStorage.setItem(AUTH_DB_CACHE_KEY, pkg); } catch (e2) {}
      }
    }
  } catch (err) {}
}

function loadCachedScopedDb_(userObj) {
  if (!userObj) return null;
  var expectedOwner = buildSessionUserKey_(userObj);
  var raw = null;
  try { raw = sessionStorage.getItem(AUTH_DB_CACHE_KEY); } catch (e1) {}
  if (!raw) {
    try { raw = localStorage.getItem(AUTH_DB_CACHE_KEY); } catch (e2) {}
  }
  if (!raw) return null;
  try {
    var parsed = JSON.parse(raw);
    if (!parsed || parsed.ownerKey !== expectedOwner || !parsed.db || !Array.isArray(parsed.db.camps)) {
      return null;
    }
    return parsed;
  } catch (err) {
    return null;
  }
}

function resumeSavedSessionFromServer_(savedSession) {
  if (!isGasRuntime() || !APP.user || SESSION_RESUME_INFLIGHT) return;
  SESSION_RESUME_INFLIGHT = true;
  var currentUser = APP.user;
  var token = String((savedSession && savedSession.sessionToken) || currentUser.sessionToken || '');
  var reqArg = JSON.stringify({
    sessionToken: token,
    userCtx: buildClientUserContext(currentUser)
  });

  var fallbackLoadDb = function () {
    callGasWithRetry('loadWebAppDbForUserGas', [JSON.stringify(buildClientUserContext(APP.user))], function (dbRes) {
      SESSION_RESUME_INFLIGHT = false;
      if (!APP.user) return;
      if (dbRes && dbRes.success) {
        applyLoadedGasDb(dbRes);
        renderCurrentAndGlobal();
      }
    }, function () {
      SESSION_RESUME_INFLIGHT = false;
    }, 1);
  };

  callGasWithRetry('resumeSavedSessionGas', [reqArg], function (res) {
    SESSION_RESUME_INFLIGHT = false;
    if (!APP.user) return;
    if (res && res.authInvalid === true) {
      doLogoutApp(res.message || 'Phiên đăng nhập đã hết hiệu lực. Vui lòng đăng nhập lại!', 'error');
      return;
    }
    if (!res || !res.success) {
      // Lỗi tạm thời trên máy chủ -> giữ nguyên phiên đăng nhập, không đá người dùng ra ngoài
      return;
    }
    if (res.user) {
      var refreshedUser = res.user;
      if (res.sessionToken && !refreshedUser.sessionToken) {
        refreshedUser.sessionToken = res.sessionToken;
      }
      APP.user = refreshedUser;
      var uLbl = document.getElementById('lblActiveUser');
      var rLbl = document.getElementById('lblActiveRoleBadge');
      var drwUser = document.getElementById('lblDrawerUser');
      var drwRole = document.getElementById('lblDrawerRole');
      if (uLbl) uLbl.innerText = refreshedUser.fullName || '';
      if (rLbl) rLbl.innerText = refreshedUser.roleShort || refreshedUser.roleName || '';
      if (drwUser) drwUser.innerText = refreshedUser.fullName || 'Người dùng';
      if (drwRole) drwRole.innerText = refreshedUser.roleName || refreshedUser.roleShort || '';
      savePersistedAuthSession_(refreshedUser, {
        keepStorageMode: true,
        sessionToken: res.sessionToken || refreshedUser.sessionToken || token,
        activeTab: APP.activeTab
      });
      applyRoleVisibility();
    }
    applyLoadedGasDb(res);
    // Kiểm tra lại tab hiện tại nếu quyền của tài khoản vừa được Admin thay đổi trên Sheets
    switchTab(APP.activeTab || (isCamperRoleUser(APP.user) ? 'portal' : 'dashboard'));
  }, function (err) {
    var msg = String((err && err.message) || err || '');
    // Tương thích ngược nếu Code.gs chưa kịp cập nhật hàm resumeSavedSessionGas
    if (msg.indexOf('resumeSavedSessionGas') !== -1 || msg.indexOf('Hàm API không hợp lệ') !== -1) {
      fallbackLoadDb();
      return;
    }
    // Rớt mạng / 4G chập chờn khi nhấn F5 -> tuyệt đối giữ nguyên phiên đăng nhập đã lưu!
    SESSION_RESUME_INFLIGHT = false;
  }, 1);
}

function setLoggedInUser(userObj, opts) {
  var prevUserKey = buildSessionUserKey_(APP.user);
  var nextUserKey = buildSessionUserKey_(userObj);
  APP.user = userObj;
  var gate = document.getElementById('gateLoginScreen');
  var shell = document.getElementById('appShell');
  if (gate) gate.classList.add('hidden');
  if (shell) {
    shell.classList.remove('hidden');
    shell.classList.add('flex');
  }
  try { document.documentElement.classList.remove('tx-has-saved-session'); } catch (e0) {}
  document.getElementById('lblActiveUser').innerText = userObj.fullName;
  document.getElementById('lblActiveRoleBadge').innerText = userObj.roleShort || userObj.roleName;
  var drwUser = document.getElementById('lblDrawerUser');
  var drwRole = document.getElementById('lblDrawerRole');
  if (drwUser) drwUser.innerText = userObj.fullName || 'Người dùng';
  if (drwRole) drwRole.innerText = userObj.roleName || userObj.roleShort || '';
  applyRoleVisibility();

  var isRestore = !!(opts && opts.isSessionRestore);
  var targetTab = '';
  if (isRestore && opts && opts.preferredTab) {
    targetTab = opts.preferredTab;
  } else if (isCamperRoleUser(userObj)) {
    targetTab = 'portal';
  } else if (prevUserKey && prevUserKey !== nextUserKey) {
    targetTab = 'dashboard';
  } else {
    targetTab = APP.activeTab || 'dashboard';
  }

  switchTab(targetTab);
  savePersistedAuthSession_(userObj, {
    keepStorageMode: !!(opts && opts.keepStorageMode),
    persistent: opts && typeof opts.persistent === 'boolean' ? opts.persistent : undefined,
    sessionToken: userObj.sessionToken || (opts && opts.sessionToken) || '',
    activeTab: APP.activeTab
  });
  if (APP.gasDbLoaded) {
    saveCachedScopedDb_(DB, userObj, APP.mailQuota);
  }
}

function doLogoutApp(customMsg, customType) {
  APP.user = null;
  APP.gasDbLoaded = false;
  clearPersistedAuthSession_();
  var gate = document.getElementById('gateLoginScreen');
  var shell = document.getElementById('appShell');
  if (shell) {
    shell.classList.add('hidden');
    shell.classList.remove('flex');
  }
  if (gate) gate.classList.remove('hidden');
  var passInp = document.getElementById('gateStaffPass');
  if (passInp) passInp.value = '';
  gateBackToEmail();
  showGateAlert(
    typeof customMsg === 'string' && customMsg ? customMsg : 'Đã đăng xuất an toàn khỏi hệ thống.',
    typeof customType === 'string' && customType ? customType : 'info'
  );
  refreshIcons();
}
function showGateAlert(msg) {
  var type = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 'error';
  var box = document.getElementById('gateAlertBox');
  if (!box) return;
  if (!msg) {
    box.classList.add('hidden');
    return;
  }
  var cls = type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-300' : type === 'info' ? 'bg-blue-50 text-blue-800 border border-blue-200' : 'bg-red-50 text-red-800 border border-red-300';
  box.className = 'p-3 rounded-xl font-semibold leading-relaxed ' + cls;
  box.innerHTML = msg;
  box.classList.remove('hidden');
}
function switchGateTab(mode) {
  showGateAlert('');
  var isStd = mode === 'student';
  document.getElementById('gatePaneStd').classList.toggle('hidden', !isStd);
  document.getElementById('gatePaneStaff').classList.toggle('hidden', isStd);
  document.getElementById('gateTabStd').className = 'py-2.5 rounded-xl transition ' + (isStd ? 'bg-red-700 text-white shadow-xs' : 'text-stone-600 hover:text-red-700');
  document.getElementById('gateTabStaff').className = 'py-2.5 rounded-xl transition ' + (!isStd ? 'bg-red-700 text-white shadow-xs' : 'text-stone-600 hover:text-red-700');
}
function gateBackToEmail() {
  showGateAlert('');
  document.getElementById('gateStepOtp').classList.add('hidden');
  document.getElementById('gateStepEmail').classList.remove('hidden');
}
var TRACKED_DB_SHEET_KEYS = ['config', 'permMatrix', 'users', 'camps', 'students', 'regs', 'shirtRegs', 'lichTrinh', 'kinhPhi', 'phanCong', 'cauHinhMonThi', 'diemToanDoan', 'diemThi', 'bocTham', 'keoCo', 'attendance'];
function captureServerDbSnapshot(dbObj) {
  APP.serverSheetSnapshots = {};
  if (!dbObj) return;
  TRACKED_DB_SHEET_KEYS.forEach(function (k) {
    try {
      APP.serverSheetSnapshots[k] = JSON.stringify(dbObj[k]);
    } catch (e) {
      APP.serverSheetSnapshots[k] = '';
    }
  });
}
function getModifiedDbKeysSinceSync(dbObj) {
  var snaps = APP.serverSheetSnapshots || {};
  var dirty = [];
  TRACKED_DB_SHEET_KEYS.forEach(function (k) {
    try {
      var cur = JSON.stringify(dbObj[k]);
      if (snaps[k] !== undefined && cur !== snaps[k]) {
        dirty.push(k);
      }
    } catch (e) {}
  });
  return dirty;
}
function applyLoadedGasDb(res) {
  if (res && res.db && Array.isArray(res.db.camps) && res.db.camps.length > 0) {
    APP.gasDbLoaded = true;
    var prevLogs = (DB && Array.isArray(DB.mailLogs)) ? DB.mailLogs : [];
    var incomingLogs = Array.isArray(res.db.mailLogs) ? res.db.mailLogs : [];
    if (incomingLogs.length === 0 && prevLogs.length > 0) {
      res.db.mailLogs = prevLogs;
    } else if (incomingLogs.length > 0 && prevLogs.length > 0) {
      var seenLogIds = {};
      var mergedLogs = [];
      incomingLogs.concat(prevLogs).forEach(function (ml) {
        if (!ml) return;
        var lid = String(ml.id || (ml.time + '_' + ml.to + '_' + ml.subject));
        if (seenLogIds[lid]) return;
        seenLogIds[lid] = true;
        mergedLogs.push(ml);
      });
      res.db.mailLogs = mergedLogs.slice(0, 150);
    } else {
      res.db.mailLogs = incomingLogs;
    }
    DB = ensureV42CampAndUiSchema(res.db);
    captureServerDbSnapshot(DB);
    applyUiCustomizationToDom();
  }
  if (res && (res.mailQuota !== undefined || res.quotaRemaining !== undefined)) {
    var qVal = res.mailQuota !== undefined ? res.mailQuota : res.quotaRemaining;
    if (qVal >= 0) updateAllMailQuotaBadges(qVal);
  }
  if (APP.user && APP.gasDbLoaded) {
    if (isCamperRoleUser(APP.user) && Array.isArray(DB.regs)) {
      var umk = normMssvClient(APP.user.mssv || (APP.user.studentInfo && APP.user.studentInfo.MSSV) || '');
      var uem = String(APP.user.email || '').trim().toLowerCase();
      var matched = DB.regs.find(function (r) {
        return (umk && normMssvClient(r.MSSV) === umk) || (uem && String(r.Email || '').trim().toLowerCase() === uem);
      });
      APP.user.maTrai = matched ? (matched.MaTrai || '') : (APP.user.maTrai || '');
      savePersistedAuthSession_(APP.user, { keepStorageMode: true, activeTab: APP.activeTab });
    }
    saveCachedScopedDb_(DB, APP.user, APP.mailQuota);
    scheduleBackgroundPortraitSizeBackfill_();
  }
}

function updateAllMailQuotaBadges(quotaNum, optTimeStr) {
  var q = Number(quotaNum);
  if (isNaN(q) || q < 0) return;
  APP.mailQuota = q;
  if (optTimeStr) APP.mailQuotaTime = optTimeStr;
  else {
    var d = new Date();
    APP.mailQuotaTime = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  var qLabel = q + ' email' + (APP.mailQuotaTime ? (' (' + APP.mailQuotaTime + ')') : '');
  document.querySelectorAll('[data-mail-quota-num]').forEach(function (el) {
    el.innerText = String(q);
    el.className = 'px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ' +
      (q <= 10 ? 'bg-rose-500 text-white' : (q <= 35 ? 'bg-amber-400 text-red-950' : 'bg-emerald-400 text-slate-950'));
  });
  document.querySelectorAll('[data-mail-quota-text]').forEach(function (el) {
    el.innerText = q + ' email';
  });
  document.querySelectorAll('[data-mail-quota-full]').forEach(function (el) {
    el.innerText = 'Hạn mức Mail hôm nay: ' + qLabel;
  });
  var legacyEl = document.getElementById('lblQuotaInfo');
  if (legacyEl) legacyEl.innerText = 'Hạn mức Mail hôm nay: ' + qLabel;
}

var QUOTA_REFRESH_INFLIGHT = false;
function refreshLiveMailQuota(silent) {
  if (isCamperRoleUser()) return;
  if (!isGasRuntime()) {
    var simLeft = Math.max(0, 100 - ((DB && Array.isArray(DB.mailLogs)) ? DB.mailLogs.length : 0));
    updateAllMailQuotaBadges(APP.mailQuota >= 0 ? APP.mailQuota : simLeft);
    if (!silent) showToast('Hạn mức gửi Mail hiện tại (chế độ xem trước): ' + APP.mailQuota + ' email/ngày.');
    return;
  }
  if (QUOTA_REFRESH_INFLIGHT) return;
  QUOTA_REFRESH_INFLIGHT = true;
  google.script.run.withSuccessHandler(function (res) {
    QUOTA_REFRESH_INFLIGHT = false;
    if (res && res.mailQuota !== undefined && res.mailQuota >= 0) {
      updateAllMailQuotaBadges(res.mailQuota, res.checkedAt || '');
      if (!silent) showToast('✓ Hạn mức gửi Gmail còn lại hôm nay: ' + res.mailQuota + ' email (cập nhật lúc ' + (res.checkedAt || APP.mailQuotaTime) + ')');
    } else if (!silent) {
      showToast('Chưa đọc được hạn mức Gmail (Admin cần chạy capQuyenHeThong trên Apps Script).', 'info');
    }
  }).withFailureHandler(function () {
    QUOTA_REFRESH_INFLIGHT = false;
  }).getMailQuotaGas();
}
window.refreshLiveMailQuota = refreshLiveMailQuota;

function callGasWithRetry(methodName, argsArray, onSuccess, onFailure) {
  var retriesLeft = arguments.length > 4 && arguments[4] !== undefined ? arguments[4] : 1;
  var runner = google.script.run.withSuccessHandler(function (res) {
    if (res === null || res === undefined) {
      if (retriesLeft > 0) {
        setTimeout(function () {
          return callGasWithRetry(methodName, argsArray, onSuccess, onFailure, retriesLeft - 1);
        }, 450);
        return;
      }
    }
    onSuccess(res);
  }).withFailureHandler(function (err) {
    if (retriesLeft > 0) {
      setTimeout(function () {
        return callGasWithRetry(methodName, argsArray, onSuccess, onFailure, retriesLeft - 1);
      }, 450);
      return;
    }
    onFailure(err);
  });
  runner[methodName].apply(runner, argsArray || []);
}
function finishAuthLock(btn, defaultLabel) {
  APP.authBusy = false;
  if (btn) {
    btn.disabled = false;
    if (defaultLabel) btn.innerText = defaultLabel;
  }
}
function completeGasLogin(res, btn, defaultLabel, closeModalFirst) {
  var userObj = res.user;
  if (userObj && res.sessionToken && !userObj.sessionToken) {
    userObj.sessionToken = res.sessionToken;
  }
  if (res.db && Array.isArray(res.db.camps) && res.db.camps.length > 0) {
    applyLoadedGasDb(res);
    if (userObj && isCamperRoleUser(userObj)) {
      if (userObj.studentInfo && Array.isArray(DB.students)) {
        var si = userObj.studentInfo;
        var smk = normMssvClient(si.MSSV);
        var existSv = DB.students.find(function (s) {
          return smk && normMssvClient(s.MSSV) === smk || si.Email && String(s.Email || '').toLowerCase() === String(si.Email).toLowerCase();
        });
        if (!existSv) DB.students.unshift(si);else Object.assign(existSv, si);
      }
      if (!userObj.maTrai && Array.isArray(DB.regs)) {
        var umk = normMssvClient(userObj.mssv || userObj.studentInfo && userObj.studentInfo.MSSV || '');
        var reg = DB.regs.find(function (r) {
          return umk && normMssvClient(r.MSSV) === umk || String(r.Email || '').toLowerCase() === String(userObj.email || '').toLowerCase();
        });
        if (reg) userObj.maTrai = reg.MaTrai;
      }
    }
    showGateAlert('');
    if (closeModalFirst) closeModal();
    setLoggedInUser(userObj);
    finishAuthLock(btn, defaultLabel);
    showToast('Xin chào ' + userObj.fullName + '!');
    return;
  }
  if (btn) {
    btn.disabled = true;
    btn.innerText = 'Đang tải dữ liệu...';
  }
  callGasWithRetry('loadWebAppDbForUserGas', [JSON.stringify(buildClientUserContext(userObj))], function (dbRes) {
    if (dbRes && dbRes.success) applyLoadedGasDb(dbRes);
    if (userObj && isCamperRoleUser(userObj) && !userObj.maTrai && Array.isArray(DB.regs)) {
      var _reg = DB.regs.find(function (r) {
        return String(r.Email || '').toLowerCase() === String(userObj.email || '').toLowerCase();
      });
      if (_reg) userObj.maTrai = _reg.MaTrai;
    }
    showGateAlert('');
    if (closeModalFirst) closeModal();
    setLoggedInUser(userObj);
    finishAuthLock(btn, defaultLabel);
    showToast('Xin chào ' + userObj.fullName + '!');
  }, function () {
    showGateAlert('');
    if (closeModalFirst) closeModal();
    setLoggedInUser(userObj);
    finishAuthLock(btn, defaultLabel);
    showToast('Xin chào ' + userObj.fullName + '!');
  }, 1);
}
function syncFromGasAndEnter(userObj) {
  if (!isGasRuntime()) {
    setLoggedInUser(userObj);
    return;
  }
  completeGasLogin({
    user: userObj
  }, null, '', false);
}
function gateLoginGoogleSession() {
  gateRequestOtp(false);
}
function findStrictPreviewStudentByEmail(rawEmail) {
  var em = String(rawEmail || '').trim().toLowerCase();
  if (!em || !em.includes('@')) return null;
  return (DB.students || []).find(function (s) {
    return String(s.Email || '').trim().toLowerCase() === em;
  }) || null;
}
function gateRequestOtp() {
  var forceResend = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : false;
  if (APP.authBusy) return;
  showGateAlert('');
  var emailEl = document.getElementById('gateStudentEmail');
  var em = String(emailEl ? emailEl.value : '').trim().toLowerCase();
  if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
    showGateAlert('Vui lòng nhập đúng định dạng địa chỉ Email sinh viên của bạn!');
    return;
  }
  var btn = document.getElementById('btnGateSendOtp');
  var defaultLbl = 'Gửi mã xác thực OTP về Gmail';
  if (isGasRuntime()) {
    APP.authBusy = true;
    if (btn) {
      btn.disabled = true;
      btn.innerText = 'Đang tra cứu DataSinhVien & gửi mã OTP...';
    }
    callGasWithRetry('requestStudentOtp', [em, !!forceResend], function (res) {
      finishAuthLock(btn, defaultLbl);
      if (!res || !res.success) {
        showGateAlert(res ? esc(res.message) : 'Không gửi được mã OTP!');
        return;
      }
      var otpKey = res.otpKey || res.email || em;
      APP.otpPending = {
        otpKey: otpKey,
        email: res.email || otpKey,
        code: '',
        expiresAt: Date.now() + (res.expiresInSec || 600) * 1000
      };
      document.getElementById('gateOtpTargetLbl').innerText = res.maskedEmail || res.email || otpKey;
      document.getElementById('gateStepEmail').classList.add('hidden');
      document.getElementById('gateStepOtp').classList.remove('hidden');
      document.getElementById('gateOtpInput').value = '';
      document.getElementById('gateOtpInput').focus();
      showGateAlert(esc(res.message), 'success');
    }, function (err) {
      finishAuthLock(btn, defaultLbl);
      showGateAlert('Lỗi gọi Apps Script (Quản trị viên hãy kiểm tra cấp quyền gửi Mail cho hàm capQuyenHeThong): ' + esc(err && err.message ? err.message : err));
    }, 0);
    return;
  }
  var sv = findStrictPreviewStudentByEmail(em);
  if (!sv) {
    showGateAlert('Địa chỉ Email này chưa có trong bảng <b>DataSinhVien<\/b>! (Trên bản xem trước hiện đang để trống dữ liệu mẫu; bạn có thể bấm nút <b>SV Nam<\/b> bên dưới để xem giao diện Trại sinh).');
    return;
  }
  var code = String(Math.floor(100000 + Math.random() * 900000));
  APP.otpPending = {
    otpKey: sv.Email,
    email: sv.Email,
    code: code,
    expiresAt: Date.now() + 600000
  };
  document.getElementById('gateOtpTargetLbl').innerText = sv.Email;
  document.getElementById('gateStepEmail').classList.add('hidden');
  document.getElementById('gateStepOtp').classList.remove('hidden');
  document.getElementById('gateOtpInput').value = code;
  showGateAlert("[B\u1EA3n xem tr\u01B0\u1EDBc] \u0110\xE3 nh\u1EADn di\u1EC7n <b>".concat(esc(sv.HoTen), " (MSSV: ").concat(esc(sv.MSSV), ")<\/b>. M\xE3 OTP m\xF4 ph\u1ECFng: <b>").concat(code, "<\/b>"), 'success');
}
function gateVerifyOtp() {
  if (APP.authBusy) return;
  var otp = String(document.getElementById('gateOtpInput').value || '').replace(/[^0-9]/g, '');
  if (otp.length !== 6) {
    showGateAlert('Vui lòng nhập đủ 6 chữ số mã OTP!');
    return;
  }
  var btn = document.getElementById('btnGateVerifyOtp');
  var defaultLbl = 'Xác nhận OTP & Đăng nhập';
  var lookupKey = APP.otpPending && (APP.otpPending.otpKey || APP.otpPending.email) || String((document.getElementById('gateStudentEmail') || {}).value || '').trim().toLowerCase();
  if (isGasRuntime()) {
    APP.authBusy = true;
    if (btn) {
      btn.disabled = true;
      btn.innerText = 'Đang xác nhận OTP & vào hệ thống...';
    }
    showGateAlert('Đang xác thực mã OTP và tải dữ liệu Hội trại Xuân 2027...', 'info');
    callGasWithRetry('verifyStudentOtpAndLogin', [lookupKey, otp, true], function (res) {
      if (!res || !res.success) {
        finishAuthLock(btn, defaultLbl);
        showGateAlert(res ? esc(res.message) : 'Xác thực OTP thất bại!');
        return;
      }
      completeGasLogin(res, btn, defaultLbl, false);
    }, function (err) {
      finishAuthLock(btn, defaultLbl);
      showGateAlert('Lỗi máy chủ khi xác nhận OTP: ' + esc(err && err.message ? err.message : err));
    }, 0);
    return;
  }
  if (!APP.otpPending || !APP.otpPending.code || Date.now() > APP.otpPending.expiresAt) {
    showGateAlert('Mã OTP đã hết hạn, vui lòng bấm "Gửi lại mã mới"!');
    return;
  }
  if (otp !== APP.otpPending.code) {
    showGateAlert('Mã OTP 6 chữ số chưa chính xác!');
    return;
  }
  var sv = findStrictPreviewStudentByEmail(APP.otpPending.email);
  if (!sv) {
    showGateAlert('Không tìm thấy hồ sơ Email này trong DataSinhVien!');
    return;
  }
  var svMk = normMssvClient(sv.MSSV);
  var reg = DB.regs.find(function (r) {
    return svMk && normMssvClient(r.MSSV) === svMk || String(r.Email || '').toLowerCase() === sv.Email.toLowerCase();
  });
  setLoggedInUser({
    username: sv.Email,
    email: sv.Email,
    mssv: sv.MSSV,
    fullName: sv.HoTen,
    role: 'trai_sinh',
    roleName: 'Trại sinh',
    roleShort: 'Trại sinh',
    maTrai: reg ? reg.MaTrai : '',
    isStudent: true,
    studentInfo: sv
  });
}
function gateStaffLogin() {
  if (APP.authBusy) return;
  showGateAlert('');
  var u = String(document.getElementById('gateStaffUser').value || '').trim();
  var p = String(document.getElementById('gateStaffPass').value || '').trim();
  if (!u || !p) {
    showGateAlert('Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu!');
    return;
  }
  var btn = document.getElementById('btnGateStaffLogin');
  var defaultLbl = 'Đăng nhập Quản trị / Điều hành';
  if (isGasRuntime()) {
    APP.authBusy = true;
    btn.disabled = true;
    btn.innerText = 'Đang đăng nhập & tải dữ liệu...';
    showGateAlert('Đang xác thực tài khoản và đồng bộ dữ liệu Hội trại Xuân 2027...', 'info');
    callGasWithRetry('loginUser', [u, p, true], function (res) {
      if (!res || !res.success) {
        finishAuthLock(btn, defaultLbl);
        showGateAlert(res ? esc(res.message) : 'Đăng nhập thất bại!');
        return;
      }
      completeGasLogin(res, btn, defaultLbl, false);
    }, function (err) {
      finishAuthLock(btn, defaultLbl);
      showGateAlert('Lỗi máy chủ Apps Script: ' + esc(err && err.message ? err.message : err));
    }, 1);
    return;
  }
  var acc = DB.users.find(function (x) {
    return String(x.Username || '').trim().toLowerCase() === u.toLowerCase() && String(x.Password || '').trim() === p;
  });
  if (!acc) {
    showGateAlert('Sai tên đăng nhập hoặc mật khẩu! (Tài khoản mặc định: <b>admin<\/b> / <b>123456<\/b>)');
    return;
  }
  setLoggedInUser({
    username: acc.Username,
    email: '',
    fullName: acc.FullName,
    role: acc.Role,
    roleName: getRoleTitle(acc.Role),
    roleShort: acc.Role === 'admin' ? 'Admin' : acc.MaTrai,
    maTrai: acc.Role === 'trai_sinh' && String(acc.MaTrai || '').toUpperCase() === 'ALL' ? '' : acc.MaTrai || 'ALL',
    isStudent: acc.Role === 'trai_sinh'
  });
}
function quickSwitchRole(preset) {
  if (isGasRuntime()) return;
  var sel1 = document.getElementById('selQuickRole');
  var sel2 = document.getElementById('selQuickRoleMobile');
  if (sel1) sel1.value = preset;
  if (sel2) sel2.value = preset;
  if (preset === 'sv_nam' || preset === 'sv_nu') {
    var targetGt = preset === 'sv_nam' ? 'Nam' : 'Nữ';
    var realSv = DB.students.find(function (s) {
      return s.GioiTinh === targetGt;
    }) || DB.students[0] || null;
    var sv = realSv || {
      Email: preset === 'sv_nam' ? 'sv.xemtruoc.nam@student.hcmue.edu.vn' : 'sv.xemtruoc.nu@student.hcmue.edu.vn',
      MSSV: preset === 'sv_nam' ? 'SV_XEM_TRUOC_NAM' : 'SV_XEM_TRUOC_NU',
      HoTen: preset === 'sv_nam' ? 'Trại sinh Nam (Chế độ xem trước)' : 'Trại sinh Nữ (Chế độ xem trước)',
      GioiTinh: targetGt,
      PhongO: 'Chưa đồng bộ Data sv',
      NganhHoc: 'KTX ĐH Sư phạm TP.HCM'
    };
    var reg = DB.regs.find(function (r) {
      return String(r.Email || '').toLowerCase() === String(sv.Email || '').toLowerCase();
    });
    setLoggedInUser({
      username: sv.Email,
      email: sv.Email,
      mssv: sv.MSSV,
      fullName: sv.HoTen,
      role: 'trai_sinh',
      roleName: 'Trại sinh',
      roleShort: 'Trại sinh',
      maTrai: reg ? reg.MaTrai : '',
      isStudent: true,
      studentInfo: sv
    });
    switchTab('portal');
    showToast("\u0110ang xem giao di\u1EC7n C\u1ED5ng Tr\u1EA1i sinh (".concat(sv.GioiTinh, ")"), 'info');
    return;
  }
  var accMap = {
    admin: {
      username: 'admin',
      fullName: 'Quản trị hệ thống (Admin)',
      role: 'admin',
      roleShort: 'Admin',
      maTrai: 'ALL'
    },
    thuong_truc_btc: {
      username: 'thuongtruc',
      fullName: 'Nguyễn Quốc Bảo',
      role: 'thuong_truc_btc',
      roleShort: 'TT BTC',
      maTrai: 'ALL'
    },
    thanh_vien_btc: {
      username: 'btc01',
      fullName: 'Lê Thanh Tùng',
      role: 'thanh_vien_btc',
      roleShort: 'TV BTC',
      maTrai: 'TT01, TT02'
    },
    trai_truong: {
      username: 'tt01',
      fullName: 'Võ Hoàng Nam',
      role: 'trai_truong',
      roleShort: 'Trại trưởng',
      maTrai: 'TT01'
    },
    trai_pho: {
      username: 'tp01',
      fullName: 'Phan Bảo Ngọc',
      role: 'trai_pho',
      roleShort: 'Trại phó',
      maTrai: 'TT01'
    },
    ctv: {
      username: 'ctv01',
      fullName: 'Đặng Mỹ Linh',
      role: 'ctv',
      roleShort: 'CTV',
      maTrai: 'ALL'
    }
  };
  var target = accMap[preset] || accMap.admin;
  setLoggedInUser(Object.assign({
    email: '',
    isStudent: false,
    roleName: getRoleTitle(target.role)
  }, target));
  showToast("\u0110\xE3 chuy\u1EC3n sang quy\u1EC1n: ".concat(getRoleTitle(target.role), " (").concat(target.maTrai, ")"), 'info');
}
function getRoleTitle(code) {
  var r = ROLES.find(function (x) {
    return x.code === code;
  });
  return r ? r.name : code;
}
function openAuthModal() {
  var defaultTab = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : 'student';
  var sampleEmails = DB.students.slice(0, 5).map(function (s) {
    return "<button type=\"button\" onclick=\"fillOtpEmail('".concat(esc(s.Email), "')\" class=\"px-2 py-1 rounded-lg bg-stone-100 hover:bg-red-50 border border-stone-200 text-[11px] font-medium text-slate-700\">").concat(esc(s.HoTen), " (").concat(esc(s.GioiTinh), ")<\/button>");
  }).join('');
  openModal('Đăng nhập Hệ thống & Xác thực Gmail OTP', "<div class=\"space-y-4\">\n      <div class=\"grid grid-cols-2 gap-1.5 bg-stone-100 p-1 rounded-xl font-bold\">\n        <button type=\"button\" id=\"authTabStd\" onclick=\"toggleAuthModalPane('student')\" class=\"py-2 rounded-lg ".concat(defaultTab === 'student' ? 'bg-red-700 text-white' : 'text-stone-600', "\">Sinh vi\xEAn<\/button>\n        <button type=\"button\" id=\"authTabStaff\" onclick=\"toggleAuthModalPane('staff')\" class=\"py-2 rounded-lg ").concat(defaultTab === 'staff' ? 'bg-red-700 text-white' : 'text-stone-600', "\">Ban T\u1ED5 ch\u1EE9c / \u0110i\u1EC1u h\xE0nh<\/button>\n      <\/div>\n\n      \n      <div id=\"authPaneStd\" class=\"").concat(defaultTab === 'student' ? '' : 'hidden', " space-y-3\">\n        <div>\n          <label class=\"block font-bold text-slate-700 mb-1\">\u0110\u1ECBa ch\u1EC9 Gmail sinh vi\xEAn \u0111\xE3 \u0111\u0103ng k\xFD KTX<\/label>\n          <input type=\"email\" id=\"authStudentEmail\" value=\"4901104001@student.hcmue.edu.vn\" placeholder=\"VD: 4901104001@student.hcmue.edu.vn\" class=\"w-full border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold\">\n          <div class=\"mt-2\">\n            <div class=\"text-[11px] text-stone-500 mb-1\">Ch\u1ECDn nhanh Gmail sinh vi\xEAn KTX m\u1EABu:<\/div>\n            <div class=\"flex flex-wrap gap-1\">").concat(sampleEmails, "<\/div>\n          <\/div>\n        <\/div>\n        <button type=\"button\" onclick=\"sendStudentOtpModal()\" class=\"w-full py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white font-extrabold\">G\u1EEDi m\xE3 x\xE1c th\u1EF1c OTP (6 ch\u1EEF s\u1ED1)<\/button>\n\n        <div id=\"authOtpStepBox\" class=\"hidden p-3.5 rounded-2xl bg-amber-50 border border-amber-300 space-y-2.5\">\n          <div class=\"text-xs text-amber-950 font-semibold\" id=\"authOtpSentHint\"><\/div>\n          <input type=\"text\" maxlength=\"6\" id=\"authOtpCodeInput\" placeholder=\"000000\" class=\"w-full border-2 border-red-400 rounded-xl py-2 text-center text-xl font-black text-red-800 otp-box bg-white\">\n          <button type=\"button\" onclick=\"verifyStudentOtpModal()\" class=\"w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold\">X\xE1c nh\u1EADn OTP & V\xE0o C\u1ED5ng \u0110\u0103ng k\xFD<\/button>\n        <\/div>\n      <\/div>\n\n      \n      <div id=\"authPaneStaff\" class=\"").concat(defaultTab === 'staff' ? '' : 'hidden', " space-y-3\">\n        <div>\n          <label class=\"block font-bold text-slate-700 mb-1\">T\xEAn \u0111\u0103ng nh\u1EADp (Username)<\/label>\n          <input type=\"text\" id=\"authStaffUser\" value=\"admin\" class=\"w-full border border-stone-300 rounded-xl px-3 py-2 font-semibold\">\n        <\/div>\n        <div>\n          <label class=\"block font-bold text-slate-700 mb-1\">M\u1EADt kh\u1EA9u<\/label>\n          <input type=\"password\" id=\"authStaffPass\" value=\"123456\" class=\"w-full border border-stone-300 rounded-xl px-3 py-2 font-semibold\">\n          <p class=\"text-[11px] text-stone-500 mt-1\">T\xE0i kho\u1EA3n m\u1EABu: <code>admin<\/code>, <code>thuongtruc<\/code>, <code>btc01<\/code>, <code>tt01<\/code>, <code>tp01<\/code>, <code>ctv01<\/code> (M\u1EADt kh\u1EA9u: <code>123456<\/code>)<\/p>\n        <\/div>\n        <button type=\"button\" onclick=\"loginStaffModal()\" class=\"w-full py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white font-extrabold\">\u0110\u0103ng nh\u1EADp Ban T\u1ED5 ch\u1EE9c<\/button>\n      <\/div>\n      <label class=\"flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50/70 border border-amber-200/80 cursor-pointer select-none text-xs\">\n        <input type=\"checkbox\" id=\"chkRememberModalSession\" checked class=\"w-4 h-4 accent-red-700 rounded cursor-pointer shrink-0\">\n        <span class=\"font-semibold text-slate-700\">Duy tr\xEC \u0111\u0103ng nh\u1EADp 30 ng\xE0y tr\xEAn thi\u1EBFt b\u1ECB n\xE0y (F5 kh\xF4ng b\u1ECB tho\xE1t)<\/span>\n      <\/label>\n    <\/div>"), "<button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 text-stone-700 text-xs font-bold\">\u0110\xF3ng<\/button>", 'max-w-md');
}
function toggleAuthModalPane(mode) {
  var isStd = mode === 'student';
  document.getElementById('authPaneStd').classList.toggle('hidden', !isStd);
  document.getElementById('authPaneStaff').classList.toggle('hidden', isStd);
  document.getElementById('authTabStd').className = 'py-2 rounded-lg ' + (isStd ? 'bg-red-700 text-white' : 'text-stone-600');
  document.getElementById('authTabStaff').className = 'py-2 rounded-lg ' + (!isStd ? 'bg-red-700 text-white' : 'text-stone-600');
}
function fillOtpEmail(em) {
  var el = document.getElementById('authStudentEmail');
  if (el) el.value = em;
}
function sendStudentOtpModal() {
  var inp = document.getElementById('authStudentEmail');
  var em = String(inp ? inp.value : '').trim().toLowerCase();
  if (!em) {
    showToast('Vui lòng nhập địa chỉ Gmail sinh viên!', 'error');
    return;
  }
  if (isGasRuntime()) {
    callGasWithRetry('requestStudentOtp', [em, false], function (res) {
      if (!res || !res.success) {
        showToast(res ? res.message : 'Không gửi được OTP!', 'error');
        return;
      }
      var otpKey = res.otpKey || res.email || em;
      APP.otpPending = {
        otpKey: otpKey,
        email: res.email || otpKey,
        mssv: res.studentMssv || '',
        code: '',
        expiresAt: Date.now() + 600000
      };
      var box = document.getElementById('authOtpStepBox');
      var hint = document.getElementById('authOtpSentHint');
      var codeInp = document.getElementById('authOtpCodeInput');
      if (box) box.classList.remove('hidden');
      if (hint) hint.innerText = res.message || 'Đã gửi mã OTP 6 chữ số tới ' + (res.maskedEmail || otpKey);
      if (codeInp) {
        codeInp.value = '';
        codeInp.focus();
      }
      showToast(res.message || 'Đã gửi mã OTP về hộp thư Gmail!');
    }, function (err) {
      showToast('Lỗi gửi OTP: ' + (err && err.message ? err.message : err), 'error');
    }, 0);
    return;
  }
  var sv = findStrictPreviewStudentByEmail(em);
  if (!sv) {
    showToast('Email này chưa có trong DataSinhVien mẫu! Hãy chọn sinh viên mẫu bên trên hoặc dùng đuôi @student.hcmue.edu.vn.', 'error');
    return;
  }
  var code = String(Math.floor(100000 + Math.random() * 900000));
  APP.otpPending = {
    otpKey: em,
    email: em,
    mssv: sv.MSSV,
    code: code,
    expiresAt: Date.now() + 600000
  };
  DB.mailLogs.unshift({
    id: 'OTP_' + Date.now(),
    to: em,
    subject: "[M\xE3 x\xE1c th\u1EF1c OTP: ".concat(code, "] \u0110\u0103ng nh\u1EADp ").concat(DB.config.TenHoiTrai),
    time: nowVNStr(),
    type: 'OTP',
    summary: "Xin ch\xE0o ".concat(sv.HoTen, " (").concat(sv.MSSV, "), m\xE3 OTP \u0111\u0103ng nh\u1EADp c\u1EE7a b\u1EA1n l\xE0 ").concat(code, " (hi\u1EC7u l\u1EF1c 10 ph\xFAt).")
  });
  persistDb();
  updateMailBadge();
  var box = document.getElementById('authOtpStepBox');
  var hint = document.getElementById('authOtpSentHint');
  var codeInp = document.getElementById('authOtpCodeInput');
  if (box) box.classList.remove('hidden');
  if (hint) hint.innerHTML = "\u0110\xE3 ph\xE1t h\xE0nh m\xE3 OTP t\u1EDBi <b>".concat(esc(em), "<\/b>! (M\xE3 m\xF4 ph\u1ECFng: <b class=\"text-red-700 underline cursor-pointer\" onclick=\"document.getElementById('authOtpCodeInput').value='").concat(code, "'\">").concat(code, "<\/b>)");
  if (codeInp) {
    codeInp.value = code;
    codeInp.focus();
  }
  showToast("\u0110\xE3 g\u1EEDi m\xE3 OTP (".concat(code, ") t\u1EDBi h\u1ED9p th\u01B0 c\u1EE7a ").concat(sv.HoTen, "!"));
}
function verifyStudentOtpModal() {
  var codeInp = document.getElementById('authOtpCodeInput');
  var entered = String(codeInp ? codeInp.value : '').replace(/[^0-9]/g, '');
  if (entered.length !== 6) {
    showToast('Vui lòng nhập đủ 6 chữ số mã OTP!', 'error');
    return;
  }
  if (isGasRuntime()) {
    var lookupKey = APP.otpPending && (APP.otpPending.otpKey || APP.otpPending.email) || '';
    callGasWithRetry('verifyStudentOtpAndLogin', [lookupKey, entered, true], function (res) {
      if (!res || !res.success) {
        showToast(res ? res.message : 'Xác thực OTP thất bại!', 'error');
        return;
      }
      completeGasLogin(res, null, '', true);
    }, function (err) {
      showToast('Lỗi xác thực OTP: ' + (err && err.message ? err.message : err), 'error');
    }, 0);
    return;
  }
  if (!APP.otpPending.email || Date.now() > APP.otpPending.expiresAt) {
    showToast('Mã OTP đã hết hạn, vui lòng bấm gửi lại!', 'error');
    return;
  }
  if (entered !== APP.otpPending.code) {
    showToast('Mã OTP 6 chữ số chưa chính xác!', 'error');
    return;
  }
  var sv = findStrictPreviewStudentByEmail(APP.otpPending.email);
  if (!sv) return;
  var svMk = normMssvClient(sv.MSSV);
  var reg = DB.regs.find(function (r) {
    return svMk && normMssvClient(r.MSSV) === svMk || String(r.Email || '').toLowerCase() === String(sv.Email || '').toLowerCase();
  });
  APP.otpPending = {
    email: '',
    code: '',
    expiresAt: 0
  };
  closeModal();
  setLoggedInUser({
    username: sv.Email || sv.MSSV,
    email: sv.Email,
    mssv: sv.MSSV,
    fullName: sv.HoTen,
    role: 'trai_sinh',
    roleName: 'Trại sinh',
    roleShort: 'Trại sinh',
    maTrai: reg ? reg.MaTrai : '',
    isStudent: true,
    studentInfo: sv
  });
  switchTab('portal');
  showToast("X\xE1c th\u1EF1c Gmail th\xE0nh c\xF4ng! Xin ch\xE0o ".concat(sv.HoTen, "."));
}
function loginStaffModal() {
  if (APP.authBusy) return;
  var u = String(document.getElementById('authStaffUser').value || '').trim();
  var p = String(document.getElementById('authStaffPass').value || '').trim();
  if (!u || !p) {
    showToast('Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu!', 'error');
    return;
  }
  if (isGasRuntime()) {
    var btn = document.querySelector('#authPaneStaff button');
    var defaultLbl = 'Đăng nhập Ban Tổ chức';
    APP.authBusy = true;
    if (btn) {
      btn.disabled = true;
      btn.innerText = 'Đang đăng nhập...';
    }
    callGasWithRetry('loginUser', [u, p, true], function (res) {
      if (!res || !res.success) {
        finishAuthLock(btn, defaultLbl);
        showToast(res ? res.message : 'Sai tên đăng nhập hoặc mật khẩu!', 'error');
        return;
      }
      completeGasLogin(res, btn, defaultLbl, true);
    }, function (err) {
      finishAuthLock(btn, defaultLbl);
      showToast('Lỗi máy chủ: ' + (err && err.message ? err.message : err), 'error');
    }, 1);
    return;
  }
  var acc = DB.users.find(function (x) {
    return String(x.Username || '').trim().toLowerCase() === u.toLowerCase() && String(x.Password || '').trim() === p;
  });
  if (!acc) {
    showToast('Sai tên đăng nhập hoặc mật khẩu!', 'error');
    return;
  }
  if (!acc.Active && String(acc.Username || '').toLowerCase() !== 'admin') {
    showToast('Tài khoản này đang tạm khóa!', 'error');
    return;
  }
  closeModal();
  setLoggedInUser({
    username: acc.Username,
    email: '',
    fullName: acc.FullName,
    role: acc.Role,
    roleName: getRoleTitle(acc.Role),
    roleShort: acc.Role === 'admin' ? 'Admin' : acc.MaTrai,
    maTrai: acc.Role === 'trai_sinh' && String(acc.MaTrai || '').toUpperCase() === 'ALL' ? '' : acc.MaTrai || 'ALL',
    isStudent: acc.Role === 'trai_sinh'
  });
  showToast("\u0110\u0103ng nh\u1EADp th\xE0nh c\xF4ng: ".concat(acc.FullName));
}
function updateMailBadge() {
  var el = document.getElementById('badgeMailCount');
  if (el) el.innerText = DB.mailLogs.length;
}
function sendSimulatedCampEmail(regObj) {
  var isResend = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : false;
  var camp = DB.camps.find(function (c) {
    return c.MaTrai === regObj.MaTrai;
  }) || {
    TenTrai: regObj.MaTrai,
    MauAo: '',
    LinkZalo: ''
  };
  if (isGasRuntime()) {
    try {
      google.script.run.sendRealConfirmEmailGas(JSON.stringify(regObj), JSON.stringify(camp), isResend);
    } catch (e) {}
  }
  var t = nowVNStr();
  regObj.TrangThaiMail = isResend ? 'Đã gửi lại' : 'Đã gửi';
  regObj.ThoiGianGuiMail = t;
  DB.mailLogs.unshift({
    id: 'MAIL_' + Date.now() + Math.floor(Math.random() * 99),
    to: regObj.Email,
    subject: "".concat(isResend ? '[Gửi lại] ' : '', "X\xE1c nh\u1EADn \u0111\u0103ng k\xFD ").concat(camp.TenTrai, " \u2013 ").concat(DB.config.TenHoiTrai),
    time: t,
    type: 'CONFIRM',
    zalo: camp.LinkZalo,
    summary: "Tr\u1EA1i sinh: ".concat(regObj.HoTen, " (").concat(regObj.MSSV, ") \u2022 Ph\xF2ng ").concat(regObj.PhongO, " \u2022 Ti\u1EC3u tr\u1EA1i: ").concat(camp.TenTrai, " \u2022 Size \xE1o: ").concat(regObj.SizeAo || 'Chưa chọn', " (M\xE0u ").concat(camp.MauAo, ").")
  });
  updateMailBadge();
}
function openMailDrawer() {
  refreshLiveMailQuota(true);
  var dr = document.getElementById('drawerMailBackdrop');
  var list = document.getElementById('mailDrawerList');
  var badgeMeta = function badgeMeta(t) {
    if (t === 'OTP') return { cls: 'bg-amber-100 text-amber-800', lbl: 'Mã OTP Gmail' };
    if (t === 'STAFF_ACC') return { cls: 'bg-blue-100 text-blue-800', lbl: 'Tài khoản Điều hành' };
    if (t === 'SIZE_INVITE') return { cls: 'bg-rose-100 text-rose-800', lbl: 'Mời ĐK Size áo - Thẻ trại' };
    if (t === 'SIZE_REMIND') return { cls: 'bg-orange-100 text-orange-900', lbl: 'Nhắc ĐK Size áo - Thẻ trại' };
    if (t === 'MEETING_WHOLE') return { cls: 'bg-red-100 text-red-900', lbl: 'Thông báo Họp toàn trại' };
    if (t === 'MEETING_SUB') return { cls: 'bg-teal-100 text-teal-800', lbl: 'Thông báo Họp tiểu trại' };
    if (t === 'PORTRAIT_APPROVED') return { cls: 'bg-emerald-100 text-emerald-900', lbl: '✓ Đã duyệt Ảnh thẻ trại' };
    if (t === 'PORTRAIT_REJECTED') return { cls: 'bg-rose-100 text-rose-900', lbl: '✕ Từ chối Ảnh thẻ - Đề nghị tải lại' };
    return { cls: 'bg-emerald-100 text-emerald-800', lbl: 'Xác nhận Tiểu trại' };
  };
  list.innerHTML = DB.mailLogs.length ? DB.mailLogs.map(function (m) {
    var bm = badgeMeta(m.type);
    return '<div class="bg-white rounded-2xl p-3.5 border border-stone-200 shadow-xs space-y-1.5 text-xs">' +
      '<div class="flex items-center justify-between gap-2">' +
        '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ' + bm.cls + '">' + esc(bm.lbl) + '</span>' +
        '<span class="text-[11px] text-stone-400">' + esc(m.time) + '</span>' +
      '</div>' +
      '<div class="font-bold text-slate-800">' + esc(m.subject) + '</div>' +
      '<div class="text-[11px] text-blue-700 font-medium">Tới: ' + esc(m.to) + (m.sender ? (' • Gửi bởi: <b>' + esc(m.sender) + '</b>') : '') + '</div>' +
      '<p class="text-stone-600 leading-relaxed">' + esc(m.summary) + '</p>' +
      (m.zalo ? ('<a href="' + esc(m.zalo) + '" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline">Mở liên kết đính kèm ↗</a>') : '') +
    '</div>';
  }).join('') : '<div class="text-center text-stone-400 py-12 text-xs">Chưa có email nào trong nhật ký phát hành.</div>';
  dr.classList.remove('hidden');
  dr.classList.add('flex');
  refreshIcons();
}
function closeMailDrawer() {
  var dr = document.getElementById('drawerMailBackdrop');
  dr.classList.add('hidden');
  dr.classList.remove('flex');
}
function getEffectiveLeaderCamp() {
  if (isCamperRoleUser()) return '';
  var al = getAllowedCampsForUser();
  if (Array.isArray(al) && al.length > 0) return al[0];
  return '';
}
function applyRoleVisibility() {
  var u = APP.user;
  var p = getUserPerms();
  var isAdmin = isAdminUser();
  var isCamper = isCamperRoleUser(u);
  var allowedCamps = getAllowedCampsForUser();
  var scoped = !isCamper && Array.isArray(allowedCamps);
  var global = isGlobalViewer();
  var leaderCamp = getEffectiveLeaderCamp();
  var sbSwitchBtn = document.getElementById('btnScopeSwitchAdmin');
  if (sbSwitchBtn && isGasRuntime()) sbSwitchBtn.classList.add('hidden');
  var scopeBanner = document.getElementById('scopeBanner');
  if (scoped && u) {
    var campNames = allowedCamps.length ? allowedCamps.map(function (mc) {
      var cObj = DB && Array.isArray(DB.camps) ? DB.camps.find(function (x) {
        return x.MaTrai === mc;
      }) : null;
      return cObj ? cObj.TenTrai : mc;
    }).join(', ') : 'Chưa gán Mã Tiểu trại';
    scopeBanner.classList.remove('hidden');
    if (u.role === 'thanh_vien_btc') {
      document.getElementById('scopeBannerText').innerHTML = "<b>Ph\xE2n quy\u1EC1n Th\xE0nh vi\xEAn BTC:<\/b> T\xE0i kho\u1EA3n <b>".concat(esc(u.fullName), "<\/b> c\xF3 \u0111\u1EA7y \u0111\u1EE7 quy\u1EC1n Tr\u1EA1i tr\u01B0\u1EDFng t\u1EA1i <b>").concat(allowedCamps.length, " ti\u1EC3u tr\u1EA1i (").concat(esc(campNames), ")<\/b> \u2022 Xem to\xE0n h\u1ED9i tr\u1EA1i t\u1EA1i <b>T\u1ED5ng quan<\/b>, <b>Tr\u1EA1i sinh<\/b> &amp; m\u1EE5c <b>Ph\xE2n c\xF4ng BTC<\/b>.");
    } else {
      document.getElementById('scopeBannerText').innerHTML = "<b>Ph\xE2n quy\u1EC1n theo Ti\u1EC3u tr\u1EA1i:<\/b> T\xE0i kho\u1EA3n <b>".concat(esc(u.fullName), "<\/b> (").concat(esc(u.roleName || u.role), ") ch\u1EC9 xem v\xE0 \u0111i\u1EC1u h\xE0nh d\u1EEF li\u1EC7u c\u1EE7a <b>").concat(esc(campNames), "<\/b>.");
    }
  } else {
    scopeBanner.classList.add('hidden');
  }
  var canSeePortal = canAccessCampPortalTab(u);
  var canSeeBudgetTbl = canViewBtcBudget(u);
  var canSeePrint = canUseOrgPrint(u);
  var isCampStaffRole = !isCamper && !!(u && (u.role === 'thanh_vien_btc' || u.role === 'trai_truong' || u.role === 'trai_pho'));
  var canSeeCampSpecs = !isCamper;
  var canSeeScoring = !isCamper;
  var canSeeStudents = !isCamper && !!(isAdmin || (u === null || u === void 0 ? void 0 : u.role) === 'thuong_truc_btc' || (u === null || u === void 0 ? void 0 : u.role) === 'thanh_vien_btc' || p.manage_students || isCampStaffRole || scoped);
  var canSeeCheckin = !isCamper && !!(canSeeStudents || p.edit_schedule || p.edit_own_camp || leaderCamp);
  var canSeeOrgMenu = canAccessOrgTab(u);
  var hasFullOrgView = canSeeBudgetTbl && canSeePrint;
  var allowExportAll15 = canExportAll15CampsExcel(u);
  var toggleEl = function toggleEl(id, show) {
    var el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', !show);
  };
  toggleEl('navBtnPortal', canSeePortal);
  toggleEl('btnHeroPortalShortcut', canSeePortal);
  var canSeeReports = canAccessReportsModule(u);
  var canSeePortraitReview = canAccessPortraitApprovalModule(u);
  toggleEl('navBtnPortraitReview', canSeePortraitReview);
  toggleEl('btnGoPortraitReviewFromShirt', canSeePortraitReview);
  toggleEl('navBtnCampSpecs', canSeeCampSpecs);
  toggleEl('navBtnCheckin', canSeeCheckin);
  toggleEl('navBtnReports', canSeeReports);
  toggleEl('navBtnScoringRewards', canSeeScoring);
  toggleEl('navBtnStudents', canSeeStudents);
  var allowShirtMail = canSendShirtSizeMail(u);
  var allowWholeMeetMail = canSendWholeCampMeetingMail(u);
  var allowSubMeetMail = canSendSubCampMeetingMail(u);
  var allowAnyNewMailMenu = allowShirtMail || allowWholeMeetMail || allowSubMeetMail;
  toggleEl('navBtnBudget', canSeeOrgMenu);
  toggleEl('navMailSectionWrap', allowAnyNewMailMenu);
  toggleEl('navBtnMailShirt', allowShirtMail);
  toggleEl('navBtnMailWholeMeeting', allowWholeMeetMail);
  toggleEl('navBtnMailSubMeeting', allowSubMeetMail);
  toggleEl('btnGoMailShirtInvite', allowShirtMail);
  toggleEl('btnGoMailShirtRemind', allowShirtMail);
  toggleEl('btnGoMailWholeFromCheckin', allowWholeMeetMail);
  toggleEl('btnGoMailSubFromCheckin', allowSubMeetMail);
  toggleEl('navBtnAdmin', !isCamper && !!p.manage_users);
  renderMobileBottomNav();
  toggleEl('btnTopMailDrawer', !isCamper);
  toggleEl('btnHeaderMailQuota', !isCamper);
  toggleEl('mobDrawerQuotaWrap', !isCamper);
  toggleEl('btnDashExportExcel', !isCamper && (!u || u.role !== 'thanh_vien_btc'));
  toggleEl('btnScoringExportToanDoan', !isCamper && (!u || u.role !== 'thanh_vien_btc'));
  toggleEl('btnDashGoScoring', !isCamper);
  var hideDashInternalKpis = shouldHideInternalDashboardKpis(u);
  toggleEl('dashKpiCardBtcTask', !hideDashInternalKpis);
  toggleEl('dashKpiCardShirts', !hideDashInternalKpis);
  toggleEl('dashKpiCardSafety', !hideDashInternalKpis);
  toggleEl('dashChartsSection', !isCamper);
  toggleEl('dashFullRankTableCard', !isCamper);
  var dashGrid = document.getElementById('dashKpiGrid');
  if (dashGrid) {
    dashGrid.className = hideDashInternalKpis ? 'grid grid-cols-1 sm:grid-cols-3 gap-3.5' : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3.5';
  }
  var dashCampsBtn = document.getElementById('btnDashGoCamps');
  if (dashCampsBtn) dashCampsBtn.innerText = isCamper ? 'Phân công trại của bạn →' : 'Chi tiết 15 trại →';
  var heroBtn = document.getElementById('btnHeroCustomizeShortcut');
  if (heroBtn) {
    heroBtn.classList.toggle('hidden', !p.manage_users);
    heroBtn.classList.toggle('inline-flex', !!p.manage_users);
  }
  APP.rewardsPillar = 'team';
  toggleEl('btnOrgTabTasks', canSeeOrgMenu);
  toggleEl('btnOrgTabBudget', canSeeBudgetTbl);
  toggleEl('btnNd30DocKinhPhi', canSeeBudgetTbl);
  toggleEl('btnOrgTabPrint', canSeePrint);
  var orgTitleEl = document.getElementById('lblOrgPaneTitle');
  var orgSubEl = document.getElementById('lblOrgPaneSubtitle');
  if (orgTitleEl) {
    orgTitleEl.innerText = hasFullOrgView
      ? 'BAN TỔ CHỨC (PHÂN CÔNG NHIỆM VỤ • KINH PHÍ • VĂN BẢN NGHỊ ĐỊNH 30)'
      : 'BAN TỔ CHỨC – PHÂN CÔNG NHIỆM VỤ 7 TIỂU BAN CHUYÊN MÔN';
  }
  if (orgSubEl) {
    orgSubEl.innerText = hasFullOrgView
      ? 'Điều phối tiến độ 7 Tiểu ban chuyên môn, quản lý dự trù – quyết toán ngân sách và xuất bản văn bản hành chính A4 chuẩn Nghị định 30/2020/NĐ-CP'
      : 'Theo dõi và cập nhật tiến độ chuẩn bị thực tế của 7 Tiểu ban chuyên môn thuộc Ban Tổ chức Hội trại Xuân 2027';
  }
  toggleEl('btnSubTabScoreCfg', isAdmin);
  toggleEl('keoCoRuleInputs', canSaveKeoCoRulesPerm(u));
  var allowMap = canAccessCampsCourtyardMap(u);
  var allowEditCampStaff = canEditCampStaffing(u);
  var hideStaffCards = shouldHideCampStaffSummaryCards(u);
  toggleEl('btnTopSyncDsdk', canSyncDsdkCampList(u));
  toggleEl('btnViewCampsMap', allowMap);
  if (!allowMap && APP.campsViewMode === 'map') {
    APP.campsViewMode = 'staff';
  }
  toggleEl('campsStaffSummaryCards', !hideStaffCards);
  toggleEl('btnExportAllCampsTop', allowExportAll15);
  toggleEl('btnExportCampStaffing', !u || u.role !== 'thanh_vien_btc');
  toggleEl('btnCampsSyncDsdk', canSyncDsdkCampList(u));
  toggleEl('btnQuickAdminRegFromCamps', isAdmin);
  toggleEl('btnCampEthnicDraw', isAdmin);
  toggleEl('btnQuickRoleMssv', allowEditCampStaff);
  toggleEl('btnSaveAllCampStaff', allowEditCampStaff);
  toggleEl('campStaffMssvTipBar', allowEditCampStaff);
  toggleEl('badgeCampStaffViewOnly', !isCamper && !allowEditCampStaff);
  var campsTitleEl = document.getElementById('lblCampsPaneTitle');
  if (campsTitleEl) {
    campsTitleEl.innerText = isAdmin
      ? '15 TIỂU TRẠI, PHÂN CÔNG NHÂN SỰ & SƠ ĐỒ SÂN TRẠI'
      : 'THÔNG TIN TIỂU TRẠI & PHÂN CÔNG NHÂN SỰ';
  }
  var matrixTitleEl = document.getElementById('lblCampStaffMatrixTitle');
  if (matrixTitleEl) {
    matrixTitleEl.innerText = isAdmin
      ? 'BẢNG ĐIỀU PHỐI & PHÂN CÔNG NHÂN SỰ 15 TIỂU TRẠI'
      : (scoped ? 'BẢNG PHÂN CÔNG NHÂN SỰ TIỂU TRẠI PHỤ TRÁCH' : 'BẢNG PHÂN CÔNG NHÂN SỰ 15 TIỂU TRẠI');
  }
  if (!canEditStudentsModule(u) && APP.studentsSub !== 'reg') {
    APP.studentsSub = 'reg';
  }
  if (!hasFullOrgView && APP.orgSubTab && APP.orgSubTab !== 'tasks') {
    APP.orgSubTab = 'tasks';
  }
  var fallbackTab = isCamper ? 'portal' : 'dashboard';
  var needRedirect = false;
  if (APP.activeTab === 'portal' && !canSeePortal) needRedirect = true;
  if (APP.activeTab === 'budget' && !canSeeOrgMenu) needRedirect = true;
  if (APP.activeTab === 'admin' && (isCamper || !p.manage_users)) needRedirect = true;
  if (APP.activeTab === 'students' && !canSeeStudents) needRedirect = true;
  if (APP.activeTab === 'checkin' && !canSeeCheckin) needRedirect = true;
  if (APP.activeTab === 'reports' && !canSeeReports) needRedirect = true;
  if (APP.activeTab === 'scoring' && !canSeeScoring) needRedirect = true;
  if (APP.activeTab === 'shirts' && !canSeeCampSpecs) needRedirect = true;
  if (APP.activeTab === 'mailshirt' && !allowShirtMail) needRedirect = true;
  if (APP.activeTab === 'mailwhole' && !allowWholeMeetMail) needRedirect = true;
  if (APP.activeTab === 'mailsub' && !allowSubMeetMail) needRedirect = true;
  if (needRedirect) {
    APP.activeTab = fallbackTab;
    document.querySelectorAll('.tab-pane').forEach(function (el) {
      return el.classList.add('hidden');
    });
    var nextPane = document.getElementById('pane-' + APP.activeTab);
    if (nextPane) nextPane.classList.remove('hidden');
    document.querySelectorAll('#sidebarNav .nav-item-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.tab === APP.activeTab);
    });
  }
}
function toggleMobileSidebar(force) {
  var sb = document.getElementById('mainSidebar');
  var ov = document.getElementById('mobileSidebarOverlay');
  if (!sb || !ov) return;
  var willShow = typeof force === 'boolean' ? force : sb.classList.contains('-translate-x-full');
  sb.classList.toggle('-translate-x-full', !willShow);
  ov.classList.toggle('hidden', !willShow);
  if (window.innerWidth < 1024) {
    document.body.style.overflow = willShow ? 'hidden' : '';
  } else {
    document.body.style.overflow = '';
  }
}

function renderMobileBottomNav() {
  var grid = document.getElementById('mobileBottomNavGrid');
  if (!grid) return;
  var u = APP.user;
  var isCamper = isCamperRoleUser(u);
  var items = [];
  if (isCamper) {
    items = [
      { tab: 'dashboard', icon: 'layout-dashboard', label: 'Tổng quan' },
      { tab: 'portal', icon: 'user-plus', label: 'ĐK Trại' },
      { tab: 'shirtreg', icon: 'id-card', label: 'Size - Thẻ' },
      { tab: 'camps', icon: 'tent', label: 'Tiểu trại' },
      { tab: 'schedule', icon: 'calendar-clock', label: 'Lịch trình' }
    ];
  } else {
    var p = getUserPerms();
    var allowedCamps = getAllowedCampsForUser();
    var scoped = Array.isArray(allowedCamps);
    var isCampStaffRole = !!(u && (u.role === 'thanh_vien_btc' || u.role === 'trai_truong' || u.role === 'trai_pho'));
    var canSeeStudents = !!(isAdminUser() || (u && u.role === 'thuong_truc_btc') || (u && u.role === 'thanh_vien_btc') || p.manage_students || isCampStaffRole || scoped);
    var canSeeCheckin = !!(canSeeStudents || p.edit_schedule || p.edit_own_camp || getEffectiveLeaderCamp());
    items.push({ tab: 'dashboard', icon: 'layout-dashboard', label: 'Tổng quan' });
    items.push(canSeeCheckin
      ? { tab: 'checkin', icon: 'clipboard-check', label: 'Điểm danh' }
      : { tab: 'camps', icon: 'tent', label: 'Tiểu trại' }
    );
    items.push({ tab: 'shirtreg', icon: 'id-card', label: 'Size - Thẻ' });
    items.push(canSeeStudents
      ? { tab: 'students', icon: 'users', label: 'Trại sinh' }
      : { tab: 'scoring', icon: 'trophy', label: 'Điểm TĐ' }
    );
    items.push({ tab: '__menu__', icon: 'menu', label: 'Danh mục' });
  }

  var primaryTabs = items.map(function (it) { return it.tab; });
  var curTab = APP.activeTab || 'dashboard';
  grid.innerHTML = items.map(function (it) {
    var isMenuBtn = it.tab === '__menu__';
    var isActive = isMenuBtn ? (primaryTabs.indexOf(curTab) === -1) : (curTab === it.tab);
    var actionAttr = isMenuBtn ? 'toggleMobileSidebar()' : ("switchTab('" + it.tab + "')");
    return '<button type="button" onclick="' + actionAttr + '" class="mob-nav-btn ' + (isActive ? 'active ' : 'text-stone-500 ') + 'flex flex-col items-center justify-center py-1 px-0.5 min-h-[48px] rounded-xl select-none">' +
      '<span class="mob-nav-pill px-2.5 py-0.5 rounded-full flex items-center justify-center transition-colors">' +
        '<i data-lucide="' + it.icon + '" class="w-4 h-4"></i>' +
      '</span>' +
      '<span class="text-[10.5px] leading-tight mt-0.5 truncate max-w-full">' + esc(it.label) + '</span>' +
    '</button>';
  }).join('');
  refreshIcons();
}
window.renderMobileBottomNav = renderMobileBottomNav;
function switchRewardsPillar() {
  APP.rewardsPillar = 'team';
  var roleBanner = document.getElementById('scoringRoleNoticeBanner');
  if (roleBanner) {
    if (isAdminUser()) {
      roleBanner.className = 'glass-card rounded-2xl px-4 py-2.5 text-xs font-semibold bg-emerald-50/90 border border-emerald-300 text-emerald-900 flex items-center gap-2';
      roleBanner.innerHTML = '<span>✓ <b>Phân quyền Quản trị (Admin):<\/b> Bạn có toàn quyền nhập điểm, quy đổi giải thưởng và cấu hình thang <b>Điểm toàn đoàn<\/b>.<\/span>';
    } else {
      roleBanner.className = 'glass-card rounded-2xl px-4 py-2.5 text-xs font-semibold bg-amber-50/90 border border-amber-300 text-amber-950 flex items-center gap-2';
      roleBanner.innerHTML = '<span>🔒 <b>Chế độ Chỉ xem:<\/b> Mục <b>Điểm toàn đoàn<\/b> chỉ có <b>Admin<\/b> mới được nhập/chỉnh sửa. Các tài khoản khác chỉ được xem bảng xếp hạng Điểm toàn đoàn.<\/span>';
    }
  }
  var teamWrap = document.getElementById('rewardsTeamWrap');
  if (teamWrap) teamWrap.classList.remove('hidden');
  renderScoringModule();
  refreshIcons();
}
function switchOrgSubTab(sub) {
  if (!canAccessOrgTab()) {
    switchTab('dashboard');
    return;
  }
  var allowed = ['tasks'];
  if (canViewBtcBudget()) allowed.push('budget');
  if (canUseOrgPrint()) allowed.push('print');
  var target = allowed.indexOf(sub) !== -1 ? sub : allowed[0];
  APP.orgSubTab = target;
  document.getElementById('orgTasksWrap').classList.toggle('hidden', target !== 'tasks');
  document.getElementById('budgetSectionWrap').classList.toggle('hidden', target !== 'budget');
  document.getElementById('orgPrintWrap').classList.toggle('hidden', target !== 'print');
  var setBtn = function setBtn(id, act) {
    var b = document.getElementById(id);
    if (!b || b.classList.contains('hidden')) return;
    b.className = 'px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 transition ' + (act ? 'bg-red-700 text-white shadow-xs' : 'text-stone-600 hover:text-red-800');
  };
  setBtn('btnOrgTabTasks', target === 'tasks');
  setBtn('btnOrgTabBudget', target === 'budget');
  setBtn('btnOrgTabPrint', target === 'print');
  if (target === 'tasks' || target === 'budget') renderBudgetAndTasks();
  if (target === 'print') previewNd30Doc(APP.currentNd30Doc || 'kehoach');
  refreshIcons();
}
function switchTab(tabId) {
  if (isCamperRoleUser() && ['dashboard', 'portal', 'shirtreg', 'camps', 'schedule'].indexOf(tabId) === -1) {
    tabId = 'portal';
  }
  if (tabId === 'portal' && !canAccessCampPortalTab()) {
    showToast('Mục Đăng ký trại chỉ dành cho Trại sinh và Admin!', 'info');
    tabId = 'dashboard';
  }
  if (tabId === 'print' && !canUseOrgPrint()) {
    showToast('Chức năng In văn bản Nghị định 30 & Bằng khen chỉ dành cho Admin và Thường trực BTC!', 'error');
    tabId = canAccessOrgTab() ? 'budget' : 'dashboard';
  }
  if (tabId === 'budget' && !canAccessOrgTab()) {
    showToast('Mục Ban tổ chức chỉ hiển thị đối với Admin và Thành viên BTC!', 'error');
    tabId = 'dashboard';
  }
  if (tabId === 'admin' && (isCamperRoleUser() || !getUserPerms().manage_users)) {
    tabId = 'dashboard';
  }
  if (tabId === 'mailshirt' && !canSendShirtSizeMail()) {
    showToast('Tính năng Gửi mail Size áo chỉ dành cho Admin và Ban Tổ chức!', 'error');
    tabId = 'dashboard';
  }
  if (tabId === 'mailwhole' && !canSendWholeCampMeetingMail()) {
    showToast('Tính năng Gửi mail Họp toàn trại chỉ dành cho Admin và Thường trực Ban Tổ chức!', 'error');
    tabId = 'dashboard';
  }
  if (tabId === 'mailsub' && !canSendSubCampMeetingMail()) {
    showToast('Tài khoản của bạn không có quyền gửi Email thông báo Họp tiểu trại!', 'error');
    tabId = 'dashboard';
  }
  if (tabId === 'portraitreview' && !canAccessPortraitApprovalModule()) {
    showToast('Chức năng Duyệt ảnh thẻ trại chỉ dành cho Admin, Ban Tổ chức, Trại trưởng và Trại phó!', 'error');
    tabId = isCamperRoleUser() ? 'shirtreg' : 'dashboard';
  }
  if (tabId === 'reports' && !canAccessReportsModule()) {
    showToast('Chức năng Nộp báo cáo chỉ dành cho Ban Tổ chức, Trại trưởng và Trại phó!', 'error');
    tabId = isCamperRoleUser() ? 'portal' : 'dashboard';
  }
  if (tabId === 'keoco') {
    APP.activeTab = 'shirts';
    APP.campSpecsSub = 'weigh';
  } else if (tabId === 'evaluation') {
    APP.activeTab = 'scoring';
    APP.rewardsPillar = 'team';
  } else if (tabId === 'print') {
    APP.activeTab = 'budget';
    APP.orgSubTab = 'print';
  } else {
    APP.activeTab = tabId;
  }
  document.querySelectorAll('.tab-pane').forEach(function (el) {
    return el.classList.add('hidden');
  });
  var target = document.getElementById('pane-' + APP.activeTab);
  if (target) target.classList.remove('hidden');
  document.querySelectorAll('#sidebarNav .nav-item-btn').forEach(function (btn) {
    btn.classList.toggle('active', btn.dataset.tab === APP.activeTab);
  });
  toggleMobileSidebar(false);
  renderMobileBottomNav();
  if (window.innerWidth < 1024 && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  if (['mailshirt', 'mailwhole', 'mailsub', 'students', 'admin'].indexOf(APP.activeTab) !== -1) {
    refreshLiveMailQuota(true);
  }
  if (APP.user) {
    updatePersistedSessionTab_();
  }
  renderActiveTab();
  refreshIcons();
}
function renderCurrentAndGlobal() {
  updateMailBadge();
  applyUiCustomizationToDom();
  var cb = document.getElementById('navBadgeCampsCount');
  if (cb && DB && Array.isArray(DB.camps)) {
    if (isCamperRoleUser()) {
      var al = getAllowedCampsForUser();
      cb.innerText = al && al[0] ? al[0] : 'Của bạn';
    } else {
      cb.innerText = DB.camps.length;
    }
  }
  document.getElementById('navBadgeSchedule').innerText = DB.lichTrinh.filter(function (x) {
    return x.TrangThai === 'Hoàn thành';
  }).length + '/' + DB.lichTrinh.length;
  syncClientShirtRegsToMainRegs(DB);
  var srBadge = document.getElementById('navBadgeShirtReg');
  if (srBadge && DB && Array.isArray(DB.regs)) {
    if (isCamperRoleUser()) {
      var mySv = getActivePortalStudent();
      var mySr = mySv ? getShirtRegRecordForCamper(mySv, DB) : null;
      srBadge.innerText = mySr ? 'Size ' + mySr.SizeAo : 'Chưa ĐK';
      srBadge.className = 'text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ' + (mySr ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800');
    } else {
      var scopedRegs = DB.regs.filter(function (r) {
        return canUserViewCamp(r.MaTrai);
      });
      var doneCnt = scopedRegs.filter(function (r) {
        return !!r.SizeAo;
      }).length;
      srBadge.innerText = doneCnt + '/' + scopedRegs.length;
      srBadge.className = 'text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ' + (doneCnt === scopedRegs.length && scopedRegs.length > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-red-800');
    }
  }
  updatePortraitReviewNavBadge_();
  var attBadge = document.getElementById('navBadgeCheckinCount');
  if (attBadge) attBadge.innerText = getAttendanceSessions().length + ' đợt';
  updateReportsNavBadge();
  updateMailNavBadges();
  renderActiveTab();
  refreshIcons();
}
function renderActiveTab() {
  switch (APP.activeTab) {
    case 'dashboard':
      renderDashboard();
      break;
    case 'portal':
      renderStudentPortal();
      break;
    case 'shirtreg':
      renderShirtRegModule();
      break;
    case 'portraitreview':
      renderPortraitReviewModule();
      break;
    case 'camps':
      renderCampsModule();
      break;
    case 'schedule':
      renderSchedule();
      break;
    case 'scoring':
      switchRewardsPillar(APP.rewardsPillar || 'team');
      break;
    case 'shirts':
      renderCampSpecsModule();
      break;
    case 'checkin':
      renderCheckinModule();
      break;
    case 'reports':
      renderReportsModule();
      break;
    case 'students':
      renderStudentsModule();
      break;
    case 'budget':
      switchOrgSubTab(APP.orgSubTab || 'tasks');
      break;
    case 'mailshirt':
      renderShirtMailModule();
      break;
    case 'mailwhole':
      renderWholeMeetingModule();
      break;
    case 'mailsub':
      renderSubMeetingModule();
      break;
    case 'admin':
      renderAdminModule();
      break;
  }
}
function getAwardPoint(maMon, code) {
  var lv = String(code || 'KHONG').toUpperCase();
  if (!lv || lv === 'KHONG') return 0;
  var cfg = DB.cauHinhMonThi.find(function (m) {
    return m.MaMon === maMon;
  }) || {
    DiemNhat: 100,
    DiemNhi: 85,
    DiemBa: 70,
    DiemKK: 55,
    DiemThamGia: 40
  };
  if (lv === 'NHAT') return Number(cfg.DiemNhat) || 0;
  if (lv === 'NHI') return Number(cfg.DiemNhi) || 0;
  if (lv === 'BA') return Number(cfg.DiemBa) || 0;
  if (lv === 'KK') return Number(cfg.DiemKK) || 0;
  if (lv === 'THAM_GIA') return Number(cfg.DiemThamGia) || 0;
  return 0;
}
function computeAllRankings() {
  var stats = getCampStatsMap();
  var list = DB.camps.map(function (c) {
    var d = DB.diemToanDoan.find(function (x) {
      return x.MaTrai === c.MaTrai;
    }) || {};
    var qt = (Number(d.QT_TratTu) || 0) + (Number(d.QT_DiemCong) || 0) - Math.abs(Number(d.QT_DiemTru) || 0) + (Number(d.QT_HoTroSe) || 0) + (Number(d.QT_KichLua) || 0) + (Number(d.QT_VanNgheKM) || 0) + (Number(d.QT_DungTrai) || 0);
    var th = (Number(d.TH_TDDNVN) || 0) + (Number(d.TH_THSe) || 0) + (Number(d.TH_TDSemaphore) || 0);
    var tt = (Number(d.TT_L1) || 0) + (Number(d.TT_L2) || 0);
    var ht = DB.cauHinhMonThi.reduce(function (sum, m) {
      return sum + getAwardPoint(m.MaMon, d[m.MaMon]);
    }, 0);
    var total = +(qt + th + tt + ht).toFixed(1);
    var st = stats[c.MaTrai] || {
      nam: 0,
      nu: 0,
      total: 0
    };
    return {
      MaTrai: c.MaTrai,
      TenTrai: c.TenTrai,
      TraiTruong: c.TraiTruong,
      MauAo: c.MauAo,
      MaMauAo: c.MaMauAo,
      MaxTotal: (Number(c.MaxNam) || 20) + (Number(c.MaxNu) || 20),
      QuanSo: st.total,
      Nam: st.nam,
      Nu: st.nu,
      qt: +qt.toFixed(1),
      th: +th.toFixed(1),
      tt: +tt.toFixed(1),
      ht: +ht.toFixed(1),
      total: total
    };
  });
  list.sort(function (a, b) {
    return b.total - a.total;
  });
  list.forEach(function (item, idx) {
    item.rank = idx > 0 && item.total === list[idx - 1].total ? list[idx - 1].rank : idx + 1;
  });
  return list;
}
function renderDashboard() {
  document.getElementById('heroTitle').innerText = DB.config.UI_HeroTitle || DB.config.TenHoiTrai || 'HỘI TRẠI XUÂN ĐINH MÙI – NĂM 2027';
  document.getElementById('heroDesc').innerText = DB.config.UI_HeroSubtitle || DB.config.MoTaNoiDung || '';
  var hideDashInternal = shouldHideInternalDashboardKpis();
  ['dashKpiCardBtcTask', 'dashKpiCardShirts', 'dashKpiCardSafety'].forEach(function (cid) {
    var cEl = document.getElementById(cid);
    if (cEl) cEl.classList.toggle('hidden', hideDashInternal);
  });
  var dashGridEl = document.getElementById('dashKpiGrid');
  if (dashGridEl) {
    dashGridEl.className = hideDashInternal ? 'grid grid-cols-1 sm:grid-cols-3 gap-3.5' : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3.5';
  }
  var stats = getCampStatsMap();
  var sumNam = 0,
    sumNu = 0,
    sumTotal = 0,
    maxCap = 0;
  DB.camps.forEach(function (c) {
    sumNam += stats[c.MaTrai].nam;
    sumNu += stats[c.MaTrai].nu;
    sumTotal += stats[c.MaTrai].total;
    maxCap += (Number(c.MaxNam) || 20) + (Number(c.MaxNu) || 20);
  });
  var totalRegDisplay = DB._isScopedPayload && !DB._hasAllRegs ? sumTotal : DB.regs.length;
  document.getElementById('kpiTotalStudents').innerText = "".concat(totalRegDisplay, " / ").concat(maxCap);
  document.getElementById('kpiGenderSplit').innerText = "Nam: ".concat(sumNam, " \u2022 N\u1EEF: ").concat(sumNu);
  var doneSch = DB.lichTrinh.filter(function (x) {
    return x.TrangThai === 'Hoàn thành';
  }).length;
  var liveSch = DB.lichTrinh.filter(function (x) {
    return x.TrangThai === 'Đang diễn ra';
  }).length;
  document.getElementById('kpiScheduleDone').innerText = "".concat(doneSch, " / ").concat(DB.lichTrinh.length);
  document.getElementById('kpiScheduleLive').innerText = "\u0110ang di\u1EC5n ra: ".concat(liveSch, " m\u1ED1c");
  var avgTask = DB.phanCong.length ? Math.round(DB.phanCong.reduce(function (s, x) {
    return s + (Number(x.TienDo) || 0);
  }, 0) / DB.phanCong.length) : 0;
  document.getElementById('kpiTaskAvg').innerText = avgTask + '%';
  var ranks = computeAllRankings();
  var top1 = ranks[0];
  document.getElementById('kpiTopCamp').innerText = top1 ? top1.TenTrai : '---';
  document.getElementById('kpiTopScore').innerText = top1 ? "T\u1ED5ng \u0111i\u1EC3m: ".concat(top1.total, " \u0111") : '';
  var sizedCount = DB.regs.filter(function (r) {
    return r.SizeAo;
  }).length;
  var maxKg = Number(DB.config.KeoCo_MaxKg) || 600;
  var reqCT = Number(DB.config.KeoCo_SoChinhThuc) || 8;
  var validKcTeams = 0;
  DB.camps.forEach(function (c) {
    var ct = DB.keoCo.filter(function (k) {
      return k.MaTrai === c.MaTrai && k.VaiTroVDV === 'Chính thức';
    });
    var kg = ct.reduce(function (s, k) {
      return s + (Number(k.CanNangKg) || 0);
    }, 0);
    if (ct.length === reqCT && kg > 0 && kg <= maxKg) validKcTeams++;
  });
  document.getElementById('kpiShirtsCount').innerText = "".concat(sizedCount, " \xE1o");
  document.getElementById('kpiKeoCoReady').innerText = "\u0110\u1ED9i K\xE9o co \u0111\u1EE7 chu\u1EA9n: ".concat(validKcTeams, "/").concat(DB.camps.length);
  var allAttSess = getAttendanceSessions();
  var btcSessCnt = allAttSess.filter(function (s) {
    return s.cat === 'hd_btc';
  }).length;
  var campSessCnt = allAttSess.filter(function (s) {
    return s.cat === 'hd_trai';
  }).length;
  document.getElementById('kpiSafetyOk').innerText = "".concat(allAttSess.length, " \u0111\u1EE3t");
  var chkRateEl = document.getElementById('kpiCheckinRate');
  if (chkRateEl) chkRateEl.innerText = "H\u0110 BTC: ".concat(btcSessCnt, " \u2022 H\u0110 Tr\u1EA1i: ").concat(campSessCnt);
  var podiumOrder = [ranks[0], ranks[1], ranks[2]].filter(Boolean);
  var medals = [{
    label: 'HẠNG NHẤT TOÀN ĐOÀN',
    bg: 'from-amber-50 to-yellow-100 border-amber-400',
    pill: 'bg-amber-500 text-white',
    icon: '🥇'
  }, {
    label: 'HẠNG NHÌ TOÀN ĐOÀN',
    bg: 'from-slate-50 to-stone-100 border-slate-300',
    pill: 'bg-slate-600 text-white',
    icon: '🥈'
  }, {
    label: 'HẠNG BA TOÀN ĐOÀN',
    bg: 'from-orange-50 to-amber-50 border-orange-300',
    pill: 'bg-orange-700 text-white',
    icon: '🥉'
  }];
  document.getElementById('podiumContainer').innerHTML = podiumOrder.map(function (r, i) {
    var m = medals[i];
    return "<div class=\"rounded-2xl p-4 bg-gradient-to-br ".concat(m.bg, " border-2 shadow-sm flex items-center justify-between gap-3\">\n      <div class=\"min-w-0\">\n        <span class=\"inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full ").concat(m.pill, "\">").concat(m.icon, " ").concat(m.label, "<\/span>\n        <div class=\"text-sm sm:text-base font-extrabold text-slate-900 mt-1.5 truncate\">").concat(esc(r.TenTrai), "<\/div>\n        <div class=\"text-xs text-stone-600 truncate\">Tr\u1EA1i tr\u01B0\u1EDFng: <b>").concat(esc(r.TraiTruong), "<\/b><\/div>\n      <\/div>\n      <div class=\"text-right shrink-0\">\n        <div class=\"text-2xl font-black text-red-800\">").concat(r.total, "<\/div>\n        <div class=\"text-[11px] font-semibold text-stone-500\">\u0111i\u1EC3m<\/div>\n      <\/div>\n    <\/div>");
  }).join('');
  if (isCamperRoleUser()) {
    var tbRank = document.getElementById('tbodyDashboardRank');
    if (tbRank) tbRank.innerHTML = '';
    return;
  }
  var q = String(document.getElementById('inpSearchRank').value || '').trim().toLowerCase();
  var filteredRanks = ranks.filter(function (r) {
    return !q || "".concat(r.MaTrai, " ").concat(r.TenTrai, " ").concat(r.TraiTruong).toLowerCase().includes(q);
  });
  document.getElementById('tbodyDashboardRank').innerHTML = filteredRanks.map(function (r) {
    var rankBadge = r.rank === 1 ? '<span class="px-2.5 py-1 rounded-lg bg-amber-500 text-white font-extrabold">#1<\/span>' : r.rank === 2 ? '<span class="px-2.5 py-1 rounded-lg bg-slate-500 text-white font-extrabold">#2<\/span>' : r.rank === 3 ? '<span class="px-2.5 py-1 rounded-lg bg-orange-700 text-white font-extrabold">#3<\/span>' : "<span class=\"font-bold text-stone-500\">#".concat(r.rank, "<\/span>");
    return "<tr class=\"hover:bg-amber-50/40 transition\">\n      <td class=\"py-2.5 px-3 text-center\">".concat(rankBadge, "<\/td>\n      <td class=\"py-2.5 px-3 font-bold text-slate-800\">\n        <button type=\"button\" onclick=\"inspectCampDetail('").concat(r.MaTrai, "')\" class=\"hover:text-red-700 hover:underline text-left\">").concat(esc(r.TenTrai), "<\/button>\n      <\/td>\n      <td class=\"py-2.5 px-3\">\n        <div class=\"font-medium text-slate-700\">").concat(esc(r.TraiTruong), "<\/div>\n        <span class=\"inline-flex items-center gap-1 text-[11px] text-stone-500\">\n          <span class=\"w-2.5 h-2.5 rounded-full inline-block\" style=\"background:").concat(esc(r.MaMauAo), "\"><\/span>\xC1o ").concat(esc(r.MauAo), "\n        <\/span>\n      <\/td>\n      <td class=\"py-2.5 px-3 text-center font-semibold\">").concat(r.QuanSo, "/").concat(r.MaxTotal, "<\/td>\n      <td class=\"py-2.5 px-3 text-center\">").concat(r.qt, "<\/td>\n      <td class=\"py-2.5 px-3 text-center\">").concat(r.th, "<\/td>\n      <td class=\"py-2.5 px-3 text-center\">").concat(r.tt, "<\/td>\n      <td class=\"py-2.5 px-3 text-center font-bold text-blue-700\">").concat(r.ht, "<\/td>\n      <td class=\"py-2.5 px-3 text-center font-black text-red-700 text-sm\">").concat(r.total, "<\/td>\n    <\/tr>");
  }).join('');
  renderDashboardCharts(ranks);
}
function renderDashboardCharts(ranks) {
  if (typeof Chart === 'undefined') return;
  var byCode = _toConsumableArray(ranks).sort(function (a, b) {
    return a.MaTrai.localeCompare(b.MaTrai);
  });
  var labels = byCode.map(function (x) {
    return x.MaTrai;
  });
  var ctx1 = document.getElementById('chartScores');
  if (ctx1) {
    if (APP.charts.scores) APP.charts.scores.destroy();
    APP.charts.scores = new Chart(ctx1, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: '15 Môn Hội trại',
          data: byCode.map(function (x) {
            return x.ht;
          }),
          backgroundColor: '#dc2626',
          borderRadius: 4
        }, {
          label: 'Điểm Quá trình',
          data: byCode.map(function (x) {
            return x.qt;
          }),
          backgroundColor: '#f59e0b',
          borderRadius: 4
        }, {
          label: 'Tập huấn & Truyền thông',
          data: byCode.map(function (x) {
            return +(x.th + x.tt).toFixed(1);
          }),
          backgroundColor: '#2563eb',
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 12,
              font: {
                size: 11
              }
            }
          }
        },
        scales: {
          x: {
            stacked: true,
            grid: {
              display: false
            }
          },
          y: {
            stacked: true,
            beginAtZero: true
          }
        }
      }
    });
  }
  var ctx2 = document.getElementById('chartGender');
  if (ctx2) {
    if (APP.charts.gender) APP.charts.gender.destroy();
    APP.charts.gender = new Chart(ctx2, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Nam',
          data: byCode.map(function (x) {
            return x.Nam;
          }),
          backgroundColor: '#2563eb',
          borderRadius: 4
        }, {
          label: 'Nữ',
          data: byCode.map(function (x) {
            return x.Nu;
          }),
          backgroundColor: '#ec4899',
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 12,
              font: {
                size: 11
              }
            }
          }
        },
        scales: {
          x: {
            grid: {
              display: false
            }
          },
          y: {
            beginAtZero: true,
            suggestedMax: 20
          }
        }
      }
    });
  }
}
function celebrateTop1() {
  if (typeof confetti === 'function') {
    confetti({
      particleCount: 110,
      spread: 75,
      origin: {
        y: 0.6
      }
    });
  }
  var ranks = computeAllRankings();
  if (ranks[0]) {
    showToast("Ch\xFAc m\u1EEBng ".concat(ranks[0].TenTrai, " \u0111ang d\u1EABn \u0111\u1EA7u Gi\u1EA3i To\xE0n \u0111o\xE0n v\u1EDBi ").concat(ranks[0].total, " \u0111i\u1EC3m!"));
  }
}
function getActivePortalStudent() {
  if (isCamperRoleUser()) {
    var umk = normMssvClient(APP.user.mssv || APP.user.username || APP.user.studentInfo && APP.user.studentInfo.MSSV || '');
    var uem = String(APP.user.email || (String(APP.user.username || '').indexOf('@') !== -1 ? APP.user.username : '') || '').trim().toLowerCase();
    var matched = DB.students.find(function (s) {
      return umk && normMssvClient(s.MSSV) === umk || uem && String(s.Email || '').trim().toLowerCase() === uem;
    });
    if (matched) return matched;
    if (APP.user.studentInfo) return APP.user.studentInfo;
    var matchedReg = DB.regs.find(function (r) {
      return umk && normMssvClient(r.MSSV) === umk || uem && String(r.Email || '').trim().toLowerCase() === uem;
    });
    if (matchedReg) return matchedReg;
    return {
      Email: uem || '',
      MSSV: APP.user.mssv || APP.user.username || '',
      HoTen: APP.user.fullName || '',
      GioiTinh: 'Nam',
      PhongO: '-',
      NganhHoc: '-'
    };
  }
  return DB.students[0] || null;
}
function isPastDeadline(isoStr) {
  var s = String(isoStr || '').trim();
  if (!s) return false;
  var dt = new Date(s);
  return !isNaN(dt.getTime()) && Date.now() > dt.getTime();
}
function formatCampBtcList(c) {
  return [c.BTCPhuTrach1 || c.BTCPhuTrach, c.BTCPhuTrach2, c.BTCPhuTrach3].map(function (x) {
    return String(x || '').trim();
  }).filter(Boolean);
}
function formatCampDeputiesList(c) {
  return [c.TraiPho1, c.TraiPho2, c.TraiPho3].map(function (x) {
    return String(x || '').trim();
  }).filter(Boolean);
}
function getCampLeaderPhone(c) {
  if (!c) return '';
  var direct = String(c.SDTTraiTruong || '').trim();
  if (direct) return direct;
  var rawTT = String(c.TraiTruong || '').trim();
  if (!rawTT) return '';
  var inlineMatch = rawTT.match(/(?:\+84|0)\d{8,10}/);
  if (inlineMatch) return inlineMatch[0];
  var svByMssv = findStudentInMasterByMssvOrRaw(rawTT);
  if (svByMssv && svByMssv.SDT) return String(svByMssv.SDT).trim();
  var normNameFn = function normNameFn(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
  };
  var cleanName = normNameFn(rawTT.replace(/\([^)]*\)/g, ''));
  if (!cleanName) return '';
  if (DB && Array.isArray(DB.regs)) {
    var sameCamp = DB.regs.find(function (r) {
      return r.MaTrai === c.MaTrai && normNameFn(r.HoTen) === cleanName && r.SDT;
    });
    if (sameCamp) return String(sameCamp.SDT).trim();
    var anyReg = DB.regs.find(function (r) {
      return normNameFn(r.HoTen) === cleanName && r.SDT;
    });
    if (anyReg) return String(anyReg.SDT).trim();
  }
  if (DB && Array.isArray(DB.students)) {
    var anySv = DB.students.find(function (s) {
      return normNameFn(s.HoTen) === cleanName && s.SDT;
    });
    if (anySv) return String(anySv.SDT).trim();
  }
  if (DB && Array.isArray(DB.shirtRegs)) {
    var anySr = DB.shirtRegs.find(function (sr) {
      return normNameFn(sr.HoTen) === cleanName && sr.SDT;
    });
    if (anySr) return String(anySr.SDT).trim();
  }
  return '';
}
function formatCampLeaderPhoneBadgeHtml(c) {
  var ph = getCampLeaderPhone(c);
  var rawTT = String(c && c.TraiTruong || '');
  if (!ph) return '';
  if (rawTT.indexOf(ph) !== -1) return '';
  return " <span class=\"inline-flex items-center gap-1 ml-1 px-2 py-0.5 rounded-lg bg-white border border-red-200 text-red-800 font-extrabold\">\uD83D\uDCDE <a href=\"tel:".concat(esc(ph), "\" class=\"hover:underline\">").concat(esc(ph), "<\/a><\/span>");
}
function renderStudentPortal() {
  var isStudentMode = isCamperRoleUser();
  document.getElementById('portalAdminNotice').classList.toggle('hidden', isStudentMode);
  var sv = getActivePortalStudent();
  if (!sv) {
    document.getElementById('portalProfileGrid').innerHTML = '<div class="sm:col-span-2 text-stone-500 font-semibold py-2">Kho dữ liệu hiện chưa có sinh viên mẫu (đã xóa toàn bộ 29 sinh viên mẫu). Hãy đồng bộ dữ liệu thật từ sheet <b>Data sv<\/b> / <b>DSDK<\/b> hoặc bấm nút <b>Thử vai Trại sinh Nam/Nữ<\/b> ở trên để xem trước giao diện đăng ký!<\/div>';
    document.getElementById('portalMyRegBox').innerHTML = '<div class="text-xs text-stone-500">Chưa chọn hồ sơ sinh viên để hiển thị.<\/div>';
    document.getElementById('portalCampGrid').innerHTML = '';
    return;
  }
  var reg = DB.regs.find(function (r) {
    return sv.MSSV && normMssvClient(r.MSSV) === normMssvClient(sv.MSSV) || String(r.Email || '').toLowerCase() === String(sv.Email || '').toLowerCase();
  }) || null;
  var camp = reg ? DB.camps.find(function (c) {
    return c.MaTrai === reg.MaTrai;
  }) : null;
  var shirtRec = reg ? getShirtRegRecordForCamper(reg, DB) : null;
  var isOpen = String(DB.config.MoDangKy || 'TRUE').toUpperCase() === 'TRUE';
  var pastCamp = isPastDeadline(DB.config.HanDangKyTrai);
  var canChangeCamp = isOpen && !pastCamp;
  var pill = document.getElementById('portalStatePill');
  pill.innerText = isOpen ? 'Cổng đăng ký đang MỞ' : 'Cổng đăng ký đã ĐÓNG';
  pill.className = 'px-2.5 py-1 rounded-full text-xs font-bold ' + (isOpen ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700');
  document.getElementById('portalProfileGrid').innerHTML = "\n    <div><span class=\"text-stone-500\">H\u1ECD v\xE0 t\xEAn:<\/span> <b class=\"text-slate-900\">".concat(esc(sv.HoTen), "<\/b> <span class=\"px-1.5 py-0.5 rounded text-[10px] font-bold ").concat(sv.GioiTinh === 'Nam' ? 'bg-blue-100 text-blue-800' : 'bg-pink-100 text-pink-800', "\">").concat(esc(sv.GioiTinh), "<\/span><\/div>\n    <div><span class=\"text-stone-500\">MSSV:<\/span> <b class=\"text-slate-900\">").concat(esc(sv.MSSV), "<\/b><\/div>\n    <div><span class=\"text-stone-500\">Ph\xF2ng \u1EDF KTX:<\/span> <b>").concat(esc(sv.PhongO || '-'), "<\/b><\/div>\n    <div><span class=\"text-stone-500\">Ng\xE0nh h\u1ECDc:<\/span> <b>").concat(esc(sv.NganhHoc || '-'), "<\/b><\/div>\n    <div class=\"sm:col-span-2\"><span class=\"text-stone-500\">Gmail x\xE1c th\u1EF1c:<\/span> <b class=\"text-red-700\">").concat(esc(sv.Email), "<\/b><\/div>\n  ");
  var usedCampSwitch = Math.max(Number(sv.LuotDoiTrai) || 0, reg ? Number(reg.SoLanDoiTrai) || 0 : 0);
  var regBox = document.getElementById('portalMyRegBox');
  if (reg && camp) {
    var shirtBanner = shirtRec ? "<div class=\"p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 flex-wrap text-xs\">\n          <div>\n            <b class=\"text-emerald-800\">\u2713 \u0110\xE3 \u0111\u0103ng k\xFD Size \xE1o: Size ".concat(esc(shirtRec.SizeAo), "<\/b>\n            <span class=\"text-stone-600 ml-1\">(").concat(esc(shirtRec.ThoiGianDKSize), ")<\/span>\n          <\/div>\n          <button type=\"button\" onclick=\"switchTab('shirtreg')\" class=\"px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold\">Xem / \u0110\u1ED5i Size \xE1o \u2192<\/button>\n        <\/div>") : "<div class=\"p-3 rounded-xl bg-amber-50 border-2 border-amber-400 flex items-center justify-between gap-2 flex-wrap text-xs\">\n          <div class=\"text-amber-950 font-semibold\">\n            <b class=\"text-red-800\">\u26A0 B\u1EAFt bu\u1ED9c:<\/b> B\u1EA1n ch\u01B0a \u0111\u0103ng k\xFD Size \xE1o t\u1EA1i c\u1ED5ng ri\xEAng (\xE1p d\u1EE5ng cho c\u1EA3 Tr\u1EA1i sinh c\u0169 &amp; m\u1EDBi)!\n          <\/div>\n          <button type=\"button\" onclick=\"switchTab('shirtreg')\" class=\"px-3.5 py-1.5 rounded-xl bg-red-700 hover:bg-red-800 text-white font-extrabold shadow-xs\">\u0110\u0103ng k\xFD Size \xE1o ngay \u2192<\/button>\n        <\/div>";
    regBox.innerHTML = "\n      <div class=\"flex items-center justify-between gap-2 flex-wrap\">\n        <div class=\"text-sm font-extrabold text-emerald-700\">\u2713 \u0110\xC3 \u0110\u0102NG K\xDD TI\u1EC2U TR\u1EA0I: ".concat(esc(camp.TenTrai), " (").concat(esc(camp.MaTrai), ")<\/div>\n        <span class=\"inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-bold\">\n          <span class=\"w-3 h-3 rounded-full\" style=\"background:").concat(esc(camp.MaMauAo), "\"><\/span>\xC1o m\xE0u ").concat(esc(camp.MauAo), "\n        <\/span>\n      <\/div>\n      <div class=\"text-xs text-stone-600 flex items-center gap-3 flex-wrap\">\n        <span>Th\u1EDDi gian \u0110K tr\u1EA1i: <b>").concat(esc(reg.ThoiGianDK), "<\/b><\/span>\n        ").concat(camp.GhiChu ? "<span>\u2022 V\u1ECB tr\xED t\u1EADp k\u1EBFt: <b>".concat(esc(camp.GhiChu), "<\/b><\/span>") : '', "\n        <span class=\"text-stone-500\">\u2022 Ti\u1EC3u tr\u1EA1i \u0111\xE3 ch\u1ED1t c\u1ED1 \u0111\u1ECBnh (kh\xF4ng \u0111\u1ED5i tr\u1EA1i)<\/span>\n      <\/div>\n      ").concat(shirtBanner, "\n      <div class=\"flex items-center gap-2 flex-wrap pt-1\">\n        ").concat(camp.LinkZalo ? "<a href=\"".concat(esc(camp.LinkZalo), "\" target=\"_blank\" rel=\"noopener noreferrer\" class=\"px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold\">Tham gia Nh\xF3m Zalo Tr\u1EA1i \u2197<\/a>") : '', "\n        <button type=\"button\" onclick=\"switchTab('camps')\" class=\"px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-red-900 border border-amber-300 text-xs font-bold\">Xem Ti\u1EC3u tr\u1EA1i c\u1EE7a b\u1EA1n \u2192<\/button>\n      <\/div>\n    ");
  } else {
    regBox.innerHTML = "\n      <div class=\"text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3 leading-relaxed\">\n        <b>Tr\u1EA1ng th\xE1i:<\/b> B\u1EA1n ch\u01B0a \u0111\u0103ng k\xFD v\xE0o Ti\u1EC3u tr\u1EA1i n\xE0o. H\xE3y b\u1EA5m <b>Ch\u1ECDn Ti\u1EC3u tr\u1EA1i n\xE0y<\/b> \u1EDF danh s\xE1ch c\xE1c ti\u1EC3u tr\u1EA1i b\xEAn d\u01B0\u1EDBi, sau \u0111\xF3 chuy\u1EC3n sang m\u1EE5c <b>\u0110\u0103ng k\xFD size \xE1o<\/b> \u0111\u1EC3 ch\u1ECDn size \xE1o tr\u1EA1i!\n      <\/div>\n    ";
  }
  var chooseBar = document.getElementById('portalChooseCampBar');
  var campGridEl = document.getElementById('portalCampGrid');
  if (reg && camp) {
    if (chooseBar) chooseBar.classList.add('hidden');
    if (campGridEl) {
      campGridEl.innerHTML = '';
      campGridEl.classList.add('hidden');
    }
    return;
  }
  if (chooseBar) chooseBar.classList.remove('hidden');
  if (campGridEl) campGridEl.classList.remove('hidden');
  var stats = getCampStatsMap();
  var availMode = document.getElementById('fltPortalAvail').value;
  campGridEl.innerHTML = DB.camps.filter(function (c) {
    if (availMode !== 'available') return true;
    var st = stats[c.MaTrai];
    return sv.GioiTinh === 'Nam' ? st.nam < c.MaxNam : st.nu < c.MaxNu;
  }).map(function (c) {
    var st = stats[c.MaTrai];
    var myQuotaCur = sv.GioiTinh === 'Nam' ? st.nam : st.nu;
    var myQuotaMax = sv.GioiTinh === 'Nam' ? c.MaxNam : c.MaxNu;
    var isFullForMe = myQuotaCur >= myQuotaMax;
    var isMyCamp = reg && reg.MaTrai === c.MaTrai;
    var actionBtn = '';
    if (isMyCamp) {
      actionBtn = "<button type=\"button\" onclick=\"switchTab('shirtreg')\" class=\"w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold\">\u2713 Tr\u1EA1i c\u1EE7a b\u1EA1n \u2022 \u0110\u0103ng k\xFD Size \xE1o \u2192<\/button>";
    } else if (!canChangeCamp) {
      actionBtn = "<button type=\"button\" disabled class=\"w-full py-2 rounded-xl bg-stone-200 text-stone-500 text-xs font-bold cursor-not-allowed\">\u0110\xE3 kh\xF3a \u0111\u0103ng k\xFD<\/button>";
    } else if (reg && usedCampSwitch >= 1) {
      actionBtn = "<button type=\"button\" disabled class=\"w-full py-2 rounded-xl bg-stone-100 text-stone-400 text-xs font-semibold cursor-not-allowed\">\u0110\xE3 h\u1EBFt l\u01B0\u1EE3t \u0111\u1ED5i tr\u1EA1i<\/button>";
    } else if (isFullForMe) {
      actionBtn = "<button type=\"button\" disabled class=\"w-full py-2 rounded-xl bg-stone-200 text-stone-500 text-xs font-bold cursor-not-allowed\">\u0110\xE3 \u0111\u1EE7 ch\u1EC9 ti\xEAu ".concat(esc(sv.GioiTinh), "<\/button>");
    } else {
      actionBtn = "<button type=\"button\" onclick=\"studentRegisterCamp('".concat(esc(sv.Email), "', '").concat(c.MaTrai, "')\" class=\"w-full py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold shadow-xs transition\">").concat(reg ? 'Đổi sang trại này' : 'Chọn Tiểu trại này', "<\/button>");
    }
    return "\n      <div class=\"glass-card rounded-2xl p-4 flex flex-col justify-between space-y-3 border-2 ".concat(isMyCamp ? 'border-emerald-500 ring-2 ring-emerald-200' : 'border-transparent', "\" style=\"border-top: 4px solid ").concat(esc(c.MaMauAo), "\">\n        <div class=\"space-y-1.5\">\n          <div class=\"flex items-center justify-between gap-1\">\n            <span class=\"px-2 py-0.5 rounded text-[11px] font-black text-white\" style=\"background:").concat(esc(c.MaMauAo), "\">").concat(esc(c.MaTrai), "<\/span>\n            <span class=\"text-[11px] font-bold text-stone-600\">\xC1o ").concat(esc(c.MauAo), "<\/span>\n          <\/div>\n          <h4 class=\"text-sm font-extrabold text-slate-900\">").concat(esc(c.TenTrai), "<\/h4>\n          <div class=\"text-[11px] text-stone-500\">TT: <b class=\"text-slate-700\">").concat(esc(c.TraiTruong || '-'), "<\/b><\/div>\n          <div class=\"grid grid-cols-2 gap-1.5 pt-1 text-[11px]\">\n            <div class=\"p-1.5 rounded-lg bg-blue-50 text-blue-900 font-bold text-center\">Nam: ").concat(st.nam, "/").concat(c.MaxNam, "<\/div>\n            <div class=\"p-1.5 rounded-lg bg-pink-50 text-pink-900 font-bold text-center\">N\u1EEF: ").concat(st.nu, "/").concat(c.MaxNu, "<\/div>\n          <\/div>\n        <\/div>\n        ").concat(actionBtn, "\n      <\/div>\n    ");
  }).join('');
}
function studentRegisterCamp(email, maTrai) {
  var sv = DB.students.find(function (s) {
    return s.Email.toLowerCase() === email.toLowerCase();
  }) || getActivePortalStudent();
  var camp = DB.camps.find(function (c) {
    return c.MaTrai === maTrai;
  });
  if (!sv || !camp) return;
  var existing = DB.regs.find(function (r) {
    return sv.MSSV && normMssvClient(r.MSSV) === normMssvClient(sv.MSSV) || r.Email.toLowerCase() === sv.Email.toLowerCase();
  });
  if (existing) {
    showToast('Tiểu trại đã được chốt cố định, Trại sinh không được phép đổi trại!', 'error');
    return;
  }
  askActionConfirm(existing ? 'Xác nhận đổi Tiểu trại (1 lần duy nhất)' : 'Xác nhận đăng ký Tiểu trại', "B\u1EA1n x\xE1c nh\u1EADn \u0111\u0103ng k\xFD h\u1ED3 s\u01A1 <b>".concat(esc(sv.HoTen), " (").concat(esc(sv.MSSV), ")<\/b> v\xE0o <b>").concat(esc(camp.TenTrai), "<\/b>?<br><br>Sau khi v\xE0o Ti\u1EC3u tr\u1EA1i, b\u1EA1n nh\u1EDB sang m\u1EE5c <b>\u0110\u0103ng k\xFD size \xE1o<\/b> \u0111\u1EC3 ch\u1ECDn size \xE1o tr\u1EA1i c\u1EE7a m\xECnh nh\xE9!"), existing ? 'Đổi sang trại này' : 'Xác nhận Đăng ký', function () {
    var stats = getCampStatsMap()[maTrai];
    if (sv.GioiTinh === 'Nam' && stats.nam >= camp.MaxNam) {
      showToast("".concat(camp.TenTrai, " v\u1EEBa \u0111\u1EE7 ch\u1EC9 ti\xEAu Nam!"), 'error');
      return;
    }
    if (sv.GioiTinh === 'Nữ' && stats.nu >= camp.MaxNu) {
      showToast("".concat(camp.TenTrai, " v\u1EEBa \u0111\u1EE7 ch\u1EC9 ti\xEAu N\u1EEF!"), 'error');
      return;
    }
    var t = nowVNStr();
    if (existing) {
      existing.MaTrai = maTrai;
      existing.ThoiGianDK = t;
      existing.SoLanDoiTrai = 1;
      sv.LuotDoiTrai = 1;
      sendSimulatedCampEmail(existing, false);
    } else {
      var newReg = {
        Email: sv.Email,
        MSSV: sv.MSSV,
        HoTen: sv.HoTen,
        GioiTinh: sv.GioiTinh,
        PhongO: sv.PhongO,
        NganhHoc: sv.NganhHoc,
        MaTrai: maTrai,
        ThoiGianDK: t,
        TrangThaiMail: 'Đã gửi',
        ThoiGianGuiMail: t,
        SizeAo: '',
        SoLanDoiTrai: sv.LuotDoiTrai || 0,
        SoLanDoiSize: 0,
        SDT: sv.SDT || ''
      };
      DB.regs.push(newReg);
      if (DB._isScopedPayload && DB.campStats && DB.campStats[maTrai]) {
        DB.campStats[maTrai].total = (Number(DB.campStats[maTrai].total) || 0) + 1;
        if (sv.GioiTinh === 'Nam') DB.campStats[maTrai].nam = (Number(DB.campStats[maTrai].nam) || 0) + 1;
        else DB.campStats[maTrai].nu = (Number(DB.campStats[maTrai].nu) || 0) + 1;
      }
      if (APP.user && isCamperRoleUser()) APP.user.maTrai = maTrai;
      sendSimulatedCampEmail(newReg, false);
      if (isGasRuntime()) {
        var regPayload = Object.assign({}, newReg, { _userCtx: buildClientUserContext() });
        google.script.run.withSuccessHandler(function (res) {
          if (res && res.success) applyLoadedGasDb(res);
          renderCurrentAndGlobal();
        }).withFailureHandler(function () {}).registerStudentCampGas(JSON.stringify(regPayload));
      }
    }
    syncClientShirtRegsToMainRegs(DB);
    if (!isGasRuntime() || !isCamperRoleUser()) persistDb();
    if (typeof confetti === 'function') confetti({
      particleCount: 70,
      spread: 60,
      origin: {
        y: 0.7
      }
    });
    renderCurrentAndGlobal();
    showToast("\u0110\xE3 \u0111\u0103ng k\xFD v\xE0o ".concat(camp.TenTrai, "! H\xE3y ch\u1ECDn Size \xE1o t\u1EA1i m\u1EE5c \"\u0110\u0103ng k\xFD size \xE1o\"."));
  });
}
function studentSaveNewSize(email) {
  switchTab('shirtreg');
}
function studentCancelReg(email) {
  showToast('Theo quy định Hội trại, Trại sinh không được hủy hoặc đổi Tiểu trại đã đăng ký!', 'error');
  return;
  askActionConfirm('Hủy đăng ký tiểu trại hiện tại', 'Sau khi hủy, bạn sẽ sử dụng <b>01 lượt đổi trại duy nhất<\/b> khi chọn tiểu trại mới. Bạn có chắc chắn muốn hủy?', 'Đồng ý hủy', function () {
    DB.regs = DB.regs.filter(function (r) {
      return r.Email.toLowerCase() !== email.toLowerCase();
    });
    var sv = DB.students.find(function (s) {
      return s.Email.toLowerCase() === email.toLowerCase();
    }) || getActivePortalStudent();
    if (sv) sv.LuotDoiTrai = 1;
    syncClientShirtRegsToMainRegs(DB);
    persistDb();
    renderCurrentAndGlobal();
    showToast('Đã hủy đăng ký tiểu trại hiện tại.');
  });
}
var SELECTED_SHIRT_SIZE_PICK = '';
var PREVIEW_SHIRT_CAMPER_KEY = '';
var SHIRT_SIZE_SPECS_MAP = {
  'S': '150 - 160 cm • 40 - 45 kg',
  'M': '160 - 165 cm • 45 - 55 kg',
  'L': '165 - 170 cm • 55 - 65 kg',
  'XL': '165 - 170 cm • 65 - 75 kg',
  'XXL': '175 - 185 cm • 75 - 85 kg'
};
function autoSuggestShirtSizeByBody() {
  var h = Number((document.getElementById('inpAutoHeightCm') || {}).value) || 0;
  var w = Number((document.getElementById('inpAutoWeightKg') || {}).value) || 0;
  var loose = !!(document.getElementById('chkPreferLooseFit') || {}).checked;
  var msgEl = document.getElementById('lblAutoSizeSuggestResult');
  var order = ['S', 'M', 'L', 'XL', 'XXL'];
  var avail = getShirtSizes();
  if (!h && !w) {
    if (msgEl) msgEl.innerHTML = 'Nhập chiều cao (cm) hoặc cân nặng (kg) để hệ thống tự động chọn sẵn Size phù hợp theo bảng chuẩn bên phải.';
    return;
  }
  var idxH = -1,
    idxW = -1;
  if (h > 0) {
    if (h < 160) idxH = 0;else if (h < 165) idxH = 1;else if (h <= 170) idxH = 2;else if (h < 175) idxH = 3;else idxH = 4;
  }
  if (w > 0) {
    if (w <= 45) idxW = 0;else if (w <= 55) idxW = 1;else if (w <= 65) idxW = 2;else if (w <= 75) idxW = 3;else idxW = 4;
  }
  var bestIdx = Math.max(idxH, idxW);
  if (bestIdx < 0) bestIdx = 2;
  if (loose && bestIdx < order.length - 1) bestIdx++;
  var suggested = order[bestIdx];
  if (avail.indexOf(suggested) !== -1) {
    SELECTED_SHIRT_SIZE_PICK = suggested;
    renderShirtRegModule();
  }
  var msgAfter = document.getElementById('lblAutoSizeSuggestResult');
  if (msgAfter) {
    msgAfter.innerHTML = "G\u1EE3i \xFD t\u1EF1 \u0111\u1ED9ng theo b\u1EA3ng chu\u1EA9n: <b class=\"text-red-800 text-xs\">Size ".concat(esc(suggested), "<\/b> (").concat(esc(SHIRT_SIZE_SPECS_MAP[suggested]), ")").concat(loose ? ' • Đã cộng +1 size mặc rộng thoải mái' : '', ".");
  }
}
function getActiveCamperForShirtPortal() {
  if (isCamperRoleUser()) {
    var sv = getActivePortalStudent();
    if (!sv) return {
      sv: null,
      reg: null
    };
    var reg = DB.regs.find(function (r) {
      return sv.MSSV && normMssvClient(r.MSSV) === normMssvClient(sv.MSSV) || String(r.Email || '').toLowerCase() === String(sv.Email || '').toLowerCase();
    }) || null;
    return {
      sv: sv,
      reg: reg
    };
  }
  var visibleRegs = DB.regs.filter(function (r) {
    return canUserViewCamp(r.MaTrai);
  });
  if (!visibleRegs.length) return {
    sv: null,
    reg: null
  };
  var chosen = null;
  if (PREVIEW_SHIRT_CAMPER_KEY) {
    chosen = visibleRegs.find(function (r) {
      return (r.MSSV || r.Email) === PREVIEW_SHIRT_CAMPER_KEY;
    }) || null;
  }
  if (!chosen) {
    chosen = visibleRegs[0];
    PREVIEW_SHIRT_CAMPER_KEY = chosen.MSSV || chosen.Email;
  }
  return {
    sv: chosen,
    reg: chosen
  };
}
var PORTRAIT_MIN_FILE_BYTES = 300 * 1024; // Tối thiểu 300KB để đảm bảo độ sắc nét khi in Thẻ trại
var PORTRAIT_MAX_FILE_BYTES = 15 * 1024 * 1024; // Tối đa 15MB (giữ nguyên 100% file gốc sắc nét)
var AUTO_PORTRAIT_SIZE_SYNC_ATTEMPTED = false;
var PORTRAIT_SIZE_SYNC_BUSY = false;
var PENDING_CAMPER_PORTRAIT_DATA_URL = '';
var PENDING_CAMPER_PORTRAIT_META = null;
var PENDING_CAMPER_PORTRAIT_BLOB_URL = '';
var PENDING_ADMIN_PORTRAIT_DATA_URL = '';
var PENDING_ADMIN_PORTRAIT_META = null;
var PENDING_ADMIN_PORTRAIT_BLOB_URL = '';

function revokePortraitBlobUrl_(target) {
  try {
    if (typeof URL !== 'undefined' && URL.revokeObjectURL) {
      if ((target === 'camper' || target === 'all') && PENDING_CAMPER_PORTRAIT_BLOB_URL) {
        URL.revokeObjectURL(PENDING_CAMPER_PORTRAIT_BLOB_URL);
        PENDING_CAMPER_PORTRAIT_BLOB_URL = '';
      }
      if ((target === 'admin' || target === 'all') && PENDING_ADMIN_PORTRAIT_BLOB_URL) {
        URL.revokeObjectURL(PENDING_ADMIN_PORTRAIT_BLOB_URL);
        PENDING_ADMIN_PORTRAIT_BLOB_URL = '';
      }
    }
  } catch (e) {}
}

function formatPortraitFileSize_(bytes) {
  var b = Number(bytes) || 0;
  if (b <= 0) return '0 KB';
  if (b >= 1024 * 1024) {
    return (b / (1024 * 1024)).toFixed(1).replace(/\.0$/, '').replace('.', ',') + ' MB';
  }
  return Math.max(1, Math.round(b / 1024)) + ' KB';
}

function formatPortraitKBClient_(kbVal) {
  var kb = Number(kbVal) || 0;
  if (kb <= 0) return '';
  if (kb >= 1024) {
    return (kb / 1024).toFixed(1).replace(/\.0$/, '').replace('.', ',') + ' MB';
  }
  return Math.max(1, Math.round(kb)) + ' KB';
}

function getCamperPortraitSizeInfo_(recOrReg, dbRef) {
  var targetDb = dbRef || DB;
  if (!recOrReg) return { hasPhoto: false, kb: 0, label: '', isUnderMin: false, hasDriveId: false };
  var sr = getShirtRegRecordForCamper(recOrReg, targetDb);
  var pInfo = getOriginalPortraitDriveUrls_(sr || recOrReg, targetDb);
  var hasPhoto = !!pInfo.rawUrl;
  if (!hasPhoto) {
    return { hasPhoto: false, kb: 0, label: '', isUnderMin: false, hasDriveId: false };
  }
  var kb = Number((sr && sr.DungLuongAnhKB) || recOrReg.DungLuongAnhKB || 0) || 0;
  // Nếu ảnh là data:image tạm trên trình duyệt (chế độ local), ước tính từ độ dài base64
  if (kb <= 0 && pInfo.rawUrl.indexOf('data:') === 0) {
    var commaPos = pInfo.rawUrl.indexOf(',');
    if (commaPos !== -1) {
      var approxBytes = Math.round((pInfo.rawUrl.length - commaPos - 1) * 0.75);
      kb = Math.max(1, Math.round(approxBytes / 1024));
    }
  }
  return {
    hasPhoto: true,
    kb: kb,
    label: kb > 0 ? formatPortraitKBClient_(kb) : '',
    isUnderMin: kb > 0 && kb < 300,
    hasDriveId: !!pInfo.fileId
  };
}

function isSupportedPortraitImageFile_(file) {
  if (!file) return false;
  var t = String(file.type || '').trim().toLowerCase();
  if (t.indexOf('image/') === 0) return true;
  var name = String(file.name || '').trim();
  return /\.(jpe?g|png|webp|heic|heif|bmp|gif|tiff?)$/i.test(name);
}

function readOriginalPortraitFileToDataUrl_(file, slotKey, onDone) {
  if (!isSupportedPortraitImageFile_(file)) {
    showToast('Vui lòng chọn đúng định dạng file hình ảnh gốc (JPG, PNG, WEBP, HEIC, TIFF, BMP)!', 'error');
    return;
  }
  if (!file.size || file.size <= 0) {
    showToast('Tệp ảnh rỗng hoặc không hợp lệ, vui lòng chọn tệp khác!', 'error');
    return;
  }
  if (file.size < PORTRAIT_MIN_FILE_BYTES) {
    showToast('Dung lượng file ảnh quá nhỏ (' + formatPortraitFileSize_(file.size) + ')! Để in Thẻ trại sắc nét không bị vỡ hình, vui lòng chọn file ảnh gốc có dung lượng từ 300KB đến 15MB.', 'error');
    return;
  }
  if (file.size > PORTRAIT_MAX_FILE_BYTES) {
    showToast('Dung lượng file ảnh (' + formatPortraitFileSize_(file.size) + ') vượt quá giới hạn 15MB! Vui lòng chọn file ảnh gốc có dung lượng từ 300KB đến 15MB.', 'error');
    return;
  }

  var reader = new FileReader();
  reader.onerror = function () {
    showToast('Không thể đọc tệp ảnh từ thiết bị. Vui lòng thử chọn lại!', 'error');
  };
  reader.onload = function (ev) {
    var rawDataUrl = String((ev && ev.target && ev.target.result) || '');
    if (!rawDataUrl || rawDataUrl.indexOf('data:') !== 0) {
      showToast('Không thể nạp dữ liệu tệp ảnh gốc. Vui lòng chọn tệp ảnh khác!', 'error');
      return;
    }

    revokePortraitBlobUrl_(slotKey);
    var blobUrl = '';
    try {
      if (typeof URL !== 'undefined' && URL.createObjectURL) {
        blobUrl = URL.createObjectURL(file);
        if (slotKey === 'admin') PENDING_ADMIN_PORTRAIT_BLOB_URL = blobUrl;
        else PENDING_CAMPER_PORTRAIT_BLOB_URL = blobUrl;
      }
    } catch (eBlob) {}

    var baseMeta = {
      width: 0,
      height: 0,
      sizeBytes: file.size,
      kb: Math.max(1, Math.round((file.size / 1024) * 10) / 10),
      sizeLabel: formatPortraitFileSize_(file.size),
      origName: file.name || 'anh_the_goc.jpg',
      mimeType: String(file.type || '').trim(),
      previewUrl: blobUrl || rawDataUrl,
      previewUnsupported: false
    };

    // Đo kích thước ảnh gốc không làm thay đổi hay nén lại bất kỳ byte nào của tệp gốc;
    // nếu trình duyệt không hỗ trợ giải mã trực tiếp định dạng HEIC/TIFF thì vẫn cho phép tải file gốc lên Google Drive bình thường.
    var probeImg = new Image();
    var settled = false;
    var finishProbe = function (w, h, unsupported) {
      if (settled) return;
      settled = true;
      baseMeta.width = w || 0;
      baseMeta.height = h || 0;
      baseMeta.previewUnsupported = !!unsupported;
      onDone(rawDataUrl, baseMeta);
    };
    var probeTimer = setTimeout(function () {
      finishProbe(0, 0, false);
    }, 1500);
    probeImg.onload = function () {
      clearTimeout(probeTimer);
      finishProbe(probeImg.naturalWidth || probeImg.width || 0, probeImg.naturalHeight || probeImg.height || 0, false);
    };
    probeImg.onerror = function () {
      clearTimeout(probeTimer);
      finishProbe(0, 0, true);
    };
    probeImg.src = blobUrl || rawDataUrl;
  };
  reader.readAsDataURL(file);
}

function handleCamperPortraitSelected(inputEl) {
  var file = inputEl && inputEl.files && inputEl.files[0];
  if (!file) return;
  if (!isSupportedPortraitImageFile_(file) || file.size < PORTRAIT_MIN_FILE_BYTES || file.size > PORTRAIT_MAX_FILE_BYTES) {
    readOriginalPortraitFileToDataUrl_(file, 'camper', function () {});
    inputEl.value = '';
    return;
  }
  readOriginalPortraitFileToDataUrl_(file, 'camper', function (dataUrl, meta) {
    PENDING_CAMPER_PORTRAIT_DATA_URL = dataUrl;
    PENDING_CAMPER_PORTRAIT_META = meta;
    renderShirtRegModule();
    var dimTxt = (meta.width && meta.height) ? (' • ' + meta.width + '×' + meta.height + ' px') : '';
    showToast('✓ Đã nạp file ảnh gốc (' + meta.sizeLabel + dimTxt + '). Hãy bấm "Xác nhận Size áo & Thẻ trại" để lưu lên hệ thống!');
  });
}

function clearPendingPortraitSelection() {
  PENDING_CAMPER_PORTRAIT_DATA_URL = '';
  PENDING_CAMPER_PORTRAIT_META = null;
  revokePortraitBlobUrl_('camper');
  var fInp = document.getElementById('inpCamperPortraitFile');
  if (fInp) fInp.value = '';
  renderShirtRegModule();
}

function extractDriveFileIdFromPortrait_(urlOrObj) {
  if (!urlOrObj) return '';
  if (typeof urlOrObj === 'object') {
    if (urlOrObj.FileIdAnhChanDung && String(urlOrObj.FileIdAnhChanDung).trim()) {
      return String(urlOrObj.FileIdAnhChanDung).trim();
    }
    urlOrObj = urlOrObj.LinkAnhChanDung || '';
  }
  var s = String(urlOrObj || '').trim();
  if (!s || s.indexOf('data:') === 0 || s.indexOf('blob:') === 0) return '';
  var mPath = s.match(/\/d\/([a-zA-Z0-9_-]{12,})/);
  if (mPath && mPath[1]) return mPath[1];
  var mQuery = s.match(/[?&]id=([a-zA-Z0-9_-]{12,})/);
  if (mQuery && mQuery[1]) return mQuery[1];
  return '';
}

function getOriginalPortraitDriveUrls_(camperOrSr, dbRef) {
  var sr = camperOrSr ? getShirtRegRecordForCamper(camperOrSr, dbRef || DB) : null;
  var rawUrl = getCamperPortraitUrl(sr || camperOrSr, dbRef || DB);
  var fid = (sr && sr.FileIdAnhChanDung ? String(sr.FileIdAnhChanDung).trim() : '') ||
            (camperOrSr && camperOrSr.FileIdAnhChanDung ? String(camperOrSr.FileIdAnhChanDung).trim() : '') ||
            extractDriveFileIdFromPortrait_(rawUrl);
  if (fid) {
    return {
      fileId: fid,
      viewUrl: 'https://drive.google.com/file/d/' + fid + '/view',
      downloadUrl: 'https://drive.google.com/uc?export=download&id=' + fid,
      thumbSmUrl: 'https://lh3.googleusercontent.com/d/' + fid + '=w400',
      thumbLgUrl: 'https://lh3.googleusercontent.com/d/' + fid + '=w1200',
      rawUrl: rawUrl || ('https://drive.google.com/file/d/' + fid + '/view')
    };
  }
  return {
    fileId: '',
    viewUrl: rawUrl,
    downloadUrl: rawUrl,
    thumbSmUrl: rawUrl,
    thumbLgUrl: rawUrl,
    rawUrl: rawUrl
  };
}

function handlePortraitImgFallback(imgEl) {
  if (!imgEl) return;
  var step = Number(imgEl.dataset.fb || '0');
  var fid = imgEl.getAttribute('data-drive-id');
  var hiRes = imgEl.getAttribute('data-hires') === '1';
  if (fid && step === 0) {
    imgEl.dataset.fb = '1';
    imgEl.src = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fid) + '&sz=' + (hiRes ? 'w1200' : 'w400');
    return;
  }
  if (step <= 1) {
    imgEl.dataset.fb = '2';
    var parent = imgEl.parentNode;
    if (parent) {
      parent.innerHTML = '<div class="w-full h-full flex flex-col items-center justify-center bg-sky-50 text-sky-800 p-1 text-center">' +
        '<span class="text-[10px] font-extrabold leading-tight">Ảnh gốc</span>' +
        '<span class="text-[9px] text-sky-600 leading-tight mt-0.5">Sẵn sàng</span>' +
      '</div>';
    }
  }
}
window.handlePortraitImgFallback = handlePortraitImgFallback;

function resolveDisplayPortraitImgHtml_(url, altName, extraCls, optHighRes) {
  if (!url) return '';
  var fid = extractDriveFileIdFromPortrait_(url);
  var displaySrc = url;
  if (fid) {
    displaySrc = 'https://lh3.googleusercontent.com/d/' + fid + (optHighRes ? '=w1200' : '=w400');
  }
  var fallbackAttr = ' data-drive-id="' + esc(fid) + '" data-hires="' + (optHighRes ? '1' : '0') + '" onerror="handlePortraitImgFallback(this)"';
  return '<img src="' + esc(displaySrc) + '" alt="' + esc(altName || 'Ảnh thẻ') + '" loading="lazy" decoding="async" class="' + (extraCls || 'w-full h-full object-cover') + '"' + fallbackAttr + '>';
}

function openCamperPortraitModal(keyOrMssv) {
  var nk = normMssvClient(keyOrMssv);
  var reg = (DB.regs || []).find(function (r) {
    return (nk && normMssvClient(r.MSSV) === nk) || String(r.Email || '').toLowerCase() === String(keyOrMssv || '').toLowerCase();
  });
  if (!reg) return;
  var sr = getShirtRegRecordForCamper(reg, DB);
  var camp = (DB.camps || []).find(function (c) { return c.MaTrai === reg.MaTrai; }) || {};
  var pInfo = getOriginalPortraitDriveUrls_(sr || reg, DB);
  var pUrl = pInfo.rawUrl;
  var sz = (sr && sr.SizeAo) || reg.SizeAo || '';
  var apInfo = getPortraitApprovalInfo_(sr || reg, DB);
  var szInfo = getCamperPortraitSizeInfo_(sr || reg, DB);
  var canApproveHere = !!(pUrl && canUserApproveCamperPortrait(reg.MaTrai));
  var rowKey = reg.MSSV || reg.Email;

  var mailStateLineHtml = apInfo.mailStatus
    ? ('<div class="text-[11px] font-bold text-indigo-700 pt-0.5">📧 ' + esc(apInfo.mailStatus) + (apInfo.mailTime ? (' (' + esc(apInfo.mailTime) + ')') : '') + '</div>')
    : '';

  var approvalBannerHtml = '';
  if (pUrl) {
    if (apInfo.status === 'Đã duyệt') {
      approvalBannerHtml =
        '<div class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs text-left space-y-0.5">' +
          '<div class="font-extrabold text-emerald-800">✓ Đã duyệt đạt chuẩn in Thẻ trại</div>' +
          (apInfo.reviewer ? '<div class="text-[11px] text-emerald-700">Người duyệt: <b>' + esc(apInfo.reviewer) + '</b>' + (apInfo.time ? (' • ' + esc(apInfo.time)) : '') + '</div>' : '') +
          (apInfo.note ? '<div class="text-[11px] text-slate-700">Ghi chú: ' + esc(apInfo.note) + '</div>' : '') +
          mailStateLineHtml +
        '</div>';
    } else if (apInfo.status === 'Yêu cầu tải lại') {
      approvalBannerHtml =
        '<div class="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs text-left space-y-0.5">' +
          '<div class="font-extrabold text-rose-800">✕ Yêu cầu Trại sinh tải lại ảnh mới</div>' +
          (apInfo.note ? '<div class="text-[11.5px] font-bold text-rose-700">Lý do: ' + esc(apInfo.note) + '</div>' : '') +
          (apInfo.reviewer ? '<div class="text-[11px] text-rose-600">Người kiểm tra: <b>' + esc(apInfo.reviewer) + '</b>' + (apInfo.time ? (' • ' + esc(apInfo.time)) : '') + '</div>' : '') +
          mailStateLineHtml +
        '</div>';
    } else {
      approvalBannerHtml =
        '<div class="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">' +
          '⏳ Ảnh đang ở trạng thái Chờ duyệt làm Thẻ trại' +
        '</div>';
    }
  }

  var approveControlsHtml = '';
  if (canApproveHere) {
    approveControlsHtml =
      '<div class="pt-2 border-t border-stone-200 flex items-center justify-center gap-2 flex-wrap">' +
        (apInfo.status !== 'Đã duyệt'
          ? ('<button type="button" id="btnModalApprovePortrait" onclick="approveSingleCamperPortrait(\'' + esc(rowKey) + '\', true, false)" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1 shadow-xs">✓ Duyệt ảnh</button>' +
             '<button type="button" onclick="approveSingleCamperPortrait(\'' + esc(rowKey) + '\', true, true)" class="px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold inline-flex items-center gap-1 shadow-xs">✓📧 Duyệt &amp; Gửi mail</button>')
          : ('<button type="button" onclick="resetSingleCamperPortraitPending(\'' + esc(rowKey) + '\', true)" class="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold">↺ Đặt lại Chờ duyệt</button>')) +
        '<button type="button" onclick="openRejectPortraitModal(\'' + esc(rowKey) + '\')" class="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1">✕ Từ chối / Đề nghị tải lại</button>' +
        ((apInfo.status === 'Đã duyệt' || apInfo.status === 'Yêu cầu tải lại')
          ? ('<button type="button" onclick="sendSinglePortraitReviewMail(\'' + esc(rowKey) + '\', true)" class="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center gap-1">📧 ' + (apInfo.mailStatus ? 'Gửi lại Mail KQ' : 'Gửi Mail KQ') + '</button>')
          : '') +
      '</div>';
  }

  var actionBtns = '';
  if (pInfo.fileId) {
    actionBtns =
      '<a href="' + esc(pInfo.downloadUrl) + '" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold inline-flex items-center gap-1.5">⬇ Tải file gốc</a>' +
      '<a href="' + esc(pInfo.viewUrl) + '" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5">Mở trên Drive ↗</a>';
  } else if (pUrl && pUrl.indexOf('http') === 0) {
    actionBtns =
      '<a href="' + esc(pUrl) + '" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5">Mở ảnh gốc ↗</a>';
  }

  openModal(
    'Ảnh chân dung Thẻ trại – ' + (reg.HoTen || reg.MSSV),
    '<div class="space-y-3 text-center">' +
      '<div class="w-52 h-68 mx-auto rounded-2xl border-2 border-stone-200 bg-stone-100 overflow-hidden shadow-sm flex flex-col items-center justify-center">' +
        (pUrl
          ? resolveDisplayPortraitImgHtml_(pInfo.viewUrl || pUrl, reg.HoTen, 'w-full h-full object-cover', true)
          : '<i data-lucide="camera-off" class="w-8 h-8 text-stone-300"></i><span class="text-xs font-bold text-stone-400 mt-1.5 px-2">Chưa tải ảnh chân dung</span>') +
      '</div>' +
      '<div class="text-xs text-slate-700 space-y-0.5">' +
        '<div class="font-extrabold text-sm text-slate-900">' + esc(reg.HoTen || '—') + ' <span class="text-stone-500 font-semibold">(' + esc(reg.MSSV || '—') + ')</span></div>' +
        '<div>' + esc(camp.TenTrai || reg.MaTrai || '—') + ' • Size áo: <b class="text-red-700">' + esc(sz || 'Chưa chọn') + '</b></div>' +
        '<div class="text-[11px] text-stone-500">' +
          (pUrl ? ('Đã tải ảnh lên lúc: <b>' + esc((sr && sr.ThoiGianTaiAnh) || reg.ThoiGianTaiAnh || 'Đã ghi nhận') + '</b>') : 'Trại sinh này chưa tải lên file ảnh chân dung.') +
        '</div>' +
        (pUrl && szInfo.kb > 0
          ? ('<div class="text-[11.5px] font-bold pt-0.5 ' + (szInfo.isUnderMin ? 'text-amber-700' : 'text-sky-800') + '">' +
              'Dung lượng ảnh tải lên: <b>' + esc(szInfo.label) + '</b>' +
              (szInfo.isUnderMin ? ' <span class="text-rose-700">(Dưới mức chuẩn 300KB — nên đề nghị tải lại ảnh nét hơn)</span>' : ' <span class="text-emerald-700">(Đạt chuẩn 300KB – 15MB)</span>') +
             '</div>')
          : '') +
        (pInfo.fileId ? '<div class="text-[11px] text-emerald-700 font-semibold pt-0.5">✓ Nguyên bản file ảnh gốc sắc nét (không nén) trên Google Drive</div>' : '') +
      '</div>' +
      approvalBannerHtml +
      approveControlsHtml +
    '</div>',
    actionBtns + '<button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-slate-800 text-xs font-bold">Đóng</button>'
  );
  refreshIcons();
}
window.openCamperPortraitModal = openCamperPortraitModal;

function onChangePreviewShirtCamper(val) {
  PREVIEW_SHIRT_CAMPER_KEY = val;
  SELECTED_SHIRT_SIZE_PICK = '';
  PENDING_CAMPER_PORTRAIT_DATA_URL = '';
  PENDING_CAMPER_PORTRAIT_META = null;
  revokePortraitBlobUrl_('camper');
  renderShirtRegModule();
}
function selectShirtSizeCard(sz) {
  SELECTED_SHIRT_SIZE_PICK = sz;
  renderShirtRegModule();
}
function renderShirtRegModule() {
  syncClientShirtRegsToMainRegs(DB);
  var isStudent = isCamperRoleUser();
  var isAdmin = isAdminUser();
  var allowedCamps = getAllowedCampsForUser();
  var isCampScoped = Array.isArray(allowedCamps);
  var sizes = getShirtSizes();
  var pastSize = isPastDeadline(DB.config.HanDangKySizeAo);
  var isOpen = String(DB.config.MoDangKy || 'TRUE').toUpperCase() === 'TRUE' && !pastSize;
  var pill = document.getElementById('shirtRegDeadlinePill');
  if (pill) {
    pill.innerText = isOpen ? 'Đang mở ĐK Size áo - Thẻ trại' : 'Đã khóa cổng đổi Size áo';
    pill.className = 'px-2.5 py-1 rounded-full text-xs font-bold ' + (isOpen ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700');
  }
  var prevBar = document.getElementById('shirtRegAdminPreviewBar');
  if (prevBar) prevBar.classList.toggle('hidden', isStudent);
  if (!isStudent) {
    var selPrev = document.getElementById('selPreviewShirtCamper');
    var visRegs = DB.regs.filter(function (r) {
      return canUserViewCamp(r.MaTrai);
    });
    if (selPrev) {
      selPrev.innerHTML = visRegs.length ? visRegs.map(function (r) {
        var key = r.MSSV || r.Email;
        var sr = getShirtRegRecordForCamper(r, DB);
        var stTag = (sr && sr.SizeAo ? ('Size ' + sr.SizeAo) : 'Chưa Size') + ' • ' + (getCamperPortraitUrl(sr || r, DB) ? 'Có ảnh' : 'Thiếu ảnh');
        return '<option value="' + esc(key) + '" ' + (key === PREVIEW_SHIRT_CAMPER_KEY ? 'selected' : '') + '>' + esc(r.MaTrai) + ' - ' + esc(r.HoTen) + ' (' + esc(r.MSSV) + ') [' + esc(stTag) + ']</option>';
      }).join('') : '<option value="">Chưa có Trại sinh</option>';
    }
  }
  var _getActiveCamperForSh = getActiveCamperForShirtPortal(),
    reg = _getActiveCamperForSh.reg;
  var infoBox = document.getElementById('shirtRegCamperInfoBox');
  var formWrap = document.getElementById('shirtRegFormInteractive');
  var receiptBox = document.getElementById('shirtRegMyReceiptCard');

  if (!reg) {
    infoBox.innerHTML = '<div class="p-2 text-amber-900 font-semibold leading-relaxed">Bạn chưa có trong <b>Danh sách Trại sinh</b> (chưa đăng ký Tiểu trại). Vui lòng vào mục <b>Đăng ký trại</b> chọn Tiểu trại trước khi thực hiện <b>Đăng ký size áo - Thẻ trại</b>!<div class="mt-2"><button type="button" onclick="switchTab(\'portal\')" class="px-3.5 py-1.5 rounded-xl bg-red-700 text-white font-extrabold">Sang mục Đăng ký trại →</button></div></div>';
    formWrap.classList.add('hidden');
    receiptBox.innerHTML = '<div class="text-stone-500 text-center py-2">Chưa có phiếu xác nhận Size áo - Thẻ trại.</div>';
  } else {
    formWrap.classList.remove('hidden');
    var camp = DB.camps.find(function (c) {
      return c.MaTrai === reg.MaTrai;
    }) || {};
    var existingSr = getShirtRegRecordForCamper(reg, DB);
    var savedPortraitUrl = getCamperPortraitUrl(existingSr || reg, DB);
    var previewPortraitUrl = (PENDING_CAMPER_PORTRAIT_DATA_URL && PENDING_CAMPER_PORTRAIT_META && PENDING_CAMPER_PORTRAIT_META.previewUrl)
      ? PENDING_CAMPER_PORTRAIT_META.previewUrl
      : (PENDING_CAMPER_PORTRAIT_DATA_URL || savedPortraitUrl);

    if (!SELECTED_SHIRT_SIZE_PICK) {
      SELECTED_SHIRT_SIZE_PICK = (existingSr && existingSr.SizeAo) ? existingSr.SizeAo : (sizes.indexOf('L') !== -1 ? 'L' : sizes[0]);
    }
    infoBox.innerHTML =
      '<div class="flex items-center justify-between gap-2 flex-wrap">' +
        '<div><span class="text-stone-500">Trại sinh:</span> <b class="text-slate-900 text-sm">' + esc(reg.HoTen) + '</b> <span class="text-stone-500">(' + esc(reg.MSSV) + ')</span></div>' +
        '<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-stone-200 font-extrabold text-slate-800">' +
          '<span class="w-3 h-3 rounded-full" style="background:' + esc(camp.MaMauAo || '#dc2626') + '"></span>' + esc(camp.TenTrai || reg.MaTrai) + ' • Áo ' + esc(camp.MauAo || '-') +
        '</span>' +
      '</div>' +
      '<div class="flex items-center gap-4 flex-wrap text-stone-600">' +
        '<span>Giới tính: <b>' + esc(reg.GioiTinh) + '</b></span>' +
        '<span>Phòng KTX: <b>' + esc(reg.PhongO || '-') + '</b></span>' +
        '<span>SĐT: <b>' + esc(reg.SDT || '-') + '</b></span>' +
      '</div>';

    document.getElementById('shirtSizeCardsGrid').innerHTML = sizes.map(function (sz) {
      var active = SELECTED_SHIRT_SIZE_PICK === sz;
      var hint = SHIRT_SIZE_SPECS_MAP[sz] || 'Form chuẩn Hội trại';
      return '<button type="button" onclick="selectShirtSizeCard(\'' + esc(sz) + '\')" class="p-3 rounded-2xl border-2 text-left transition ' +
        (active ? 'border-red-700 bg-red-50/90 ring-2 ring-red-200' : 'border-stone-200 bg-white hover:border-amber-400') + '">' +
        '<div class="flex items-center justify-between">' +
          '<span class="text-base font-black ' + (active ? 'text-red-800' : 'text-slate-900') + '">Size ' + esc(sz) + '</span>' +
          (active ? '<span class="px-2 py-0.5 rounded-full bg-red-700 text-white text-[10px] font-extrabold">Đang chọn</span>' : '') +
        '</div>' +
        '<div class="text-[11px] text-stone-500 mt-1">' + esc(hint) + '</div>' +
      '</button>';
    }).join('');

    // Cập nhật giao diện vùng tải Ảnh chân dung
    var thumbBox = document.getElementById('portraitMiniThumbBox');
    var stateBadge = document.getElementById('badgePortraitUploadState');
    var helperLbl = document.getElementById('lblPortraitHelperInfo');
    var btnClearP = document.getElementById('btnClearPendingPortrait');
    if (thumbBox) {
      if (PENDING_CAMPER_PORTRAIT_DATA_URL && PENDING_CAMPER_PORTRAIT_META && PENDING_CAMPER_PORTRAIT_META.previewUnsupported) {
        thumbBox.innerHTML = '<div class="w-full h-full flex flex-col items-center justify-center bg-blue-50 text-blue-800 p-1.5 text-center">' +
          '<i data-lucide="image" class="w-6 h-6 text-blue-600"></i>' +
          '<span class="text-[9px] font-extrabold leading-tight mt-1">FILE GỐC</span>' +
          '<span class="text-[8.5px] text-blue-600 font-bold">' + esc(PENDING_CAMPER_PORTRAIT_META.sizeLabel) + '</span>' +
        '</div>';
      } else {
        thumbBox.innerHTML = previewPortraitUrl
          ? resolveDisplayPortraitImgHtml_(previewPortraitUrl, reg.HoTen, 'w-full h-full object-cover')
          : '<i data-lucide="user-round" class="w-7 h-7 text-stone-300"></i><span class="text-[9px] font-bold text-stone-400 mt-0.5">Ảnh 3×4</span>';
      }
    }
    if (btnClearP) btnClearP.classList.toggle('hidden', !PENDING_CAMPER_PORTRAIT_DATA_URL);
    var myApInfo = getPortraitApprovalInfo_(existingSr || reg, DB);
    if (stateBadge) {
      if (PENDING_CAMPER_PORTRAIT_DATA_URL) {
        stateBadge.className = 'text-[10.5px] px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 font-extrabold';
        stateBadge.innerText = 'File ảnh gốc sẵn sàng lưu (' + (PENDING_CAMPER_PORTRAIT_META ? PENDING_CAMPER_PORTRAIT_META.sizeLabel : 'Bản gốc') + ')';
      } else if (savedPortraitUrl) {
        if (myApInfo.status === 'Đã duyệt') {
          stateBadge.className = 'text-[10.5px] px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold';
          stateBadge.innerText = '✓ Ảnh thẻ đã được duyệt';
        } else if (myApInfo.status === 'Yêu cầu tải lại') {
          stateBadge.className = 'text-[10.5px] px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-extrabold';
          stateBadge.innerText = '✕ Cần tải lại ảnh thẻ mới';
        } else {
          stateBadge.className = 'text-[10.5px] px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-extrabold';
          stateBadge.innerText = '⏳ Đã nộp ảnh • Chờ duyệt';
        }
      } else {
        stateBadge.className = 'text-[10.5px] px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-extrabold';
        stateBadge.innerText = 'Chưa tải ảnh thẻ';
      }
    }
    if (helperLbl) {
      if (PENDING_CAMPER_PORTRAIT_DATA_URL && PENDING_CAMPER_PORTRAIT_META) {
        var dimInfo = (PENDING_CAMPER_PORTRAIT_META.width && PENDING_CAMPER_PORTRAIT_META.height)
          ? (' • <b>' + PENDING_CAMPER_PORTRAIT_META.width + '×' + PENDING_CAMPER_PORTRAIT_META.height + ' px</b>')
          : '';
        helperLbl.innerHTML = '<b class="text-blue-800">Đã chọn file ảnh gốc:</b> ' + esc(PENDING_CAMPER_PORTRAIT_META.origName) + ' (<b>' + esc(PENDING_CAMPER_PORTRAIT_META.sizeLabel) + '</b>' + dimInfo + ' — giữ nguyên 100% chất lượng gốc không nén). Hãy bấm nút <b>Xác nhận</b> bên dưới để tải lên hệ thống!';
      } else if (savedPortraitUrl) {
        var savedSzInfo = getCamperPortraitSizeInfo_(existingSr || reg, DB);
        var savedSzTag = savedSzInfo.label ? (' (Dung lượng: <b>' + esc(savedSzInfo.label) + '</b>)') : '';
        helperLbl.innerHTML = '<span class="text-emerald-800 font-semibold">✓ Hồ sơ đã lưu File gốc Ảnh chân dung Thẻ trại trên Google Drive' + savedSzTag + '.</span> Bạn có thể bấm nút bên dưới nếu muốn cập nhật sang file ảnh gốc khác sắc nét hơn (<b>dung lượng từ 300KB đến 15MB</b>).';
      } else {
        helperLbl.innerHTML = 'Chọn ảnh chân dung chính diện, rõ khuôn mặt từ điện thoại hoặc máy tính (giữ nguyên 100% chất lượng file ảnh gốc sắc nét để in Thẻ trại, <b>dung lượng bắt buộc từ 300KB đến 15MB</b>).';
      }
    }

    var noteInp = document.getElementById('inpShirtRegNote');
    if (noteInp && existingSr && !noteInp.value) noteInp.value = existingSr.GhiChu || '';
    var isMyPhotoRejected = !!(savedPortraitUrl && myApInfo.status === 'Yêu cầu tải lại');
    var btnSub = document.getElementById('btnSubmitMyShirtReg');
    if (!isAdmin && !isOpen && !PENDING_CAMPER_PORTRAIT_DATA_URL && savedPortraitUrl && !isMyPhotoRejected) {
      btnSub.disabled = true;
      btnSub.innerText = 'Đã khóa cổng đổi Size áo';
      btnSub.className = 'w-full py-2.5 px-4 rounded-xl bg-stone-200 text-stone-500 text-xs font-bold cursor-not-allowed';
    } else {
      btnSub.disabled = false;
      btnSub.innerText = (existingSr && existingSr.SizeAo)
        ? (PENDING_CAMPER_PORTRAIT_DATA_URL ? 'Lưu Ảnh Thẻ trại mới & Size áo' : (isMyPhotoRejected ? 'Tải lên Ảnh Thẻ trại mới' : 'Cập nhật Size áo - Thẻ trại'))
        : 'Xác nhận Size áo & Thẻ trại';
      btnSub.className = 'w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-red-700 to-red-600 hover:from-red-800 hover:to-red-700 text-white text-xs font-extrabold shadow-md';
    }

    var hasSavedSize = !!(existingSr && existingSr.SizeAo);
    var mySzInfo = getCamperPortraitSizeInfo_(existingSr || reg, DB);
    var mySzSuffix = mySzInfo.label ? (' • ' + esc(mySzInfo.label)) : '';
    var myPhotoPillHtml = !savedPortraitUrl
      ? '<span class="px-2 py-0.5 rounded-lg bg-amber-100 text-red-800 font-bold">⚠️ Thiếu ảnh thẻ</span>'
      : (myApInfo.status === 'Đã duyệt'
        ? '<span class="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 font-extrabold">✓ Ảnh đã duyệt' + mySzSuffix + '</span>'
        : (myApInfo.status === 'Yêu cầu tải lại'
          ? '<span class="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 font-extrabold">✕ Cần tải lại ảnh' + mySzSuffix + '</span>'
          : '<span class="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 font-extrabold">⏳ Ảnh chờ duyệt' + mySzSuffix + '</span>'));
    var myApprovalDetailHtml = '';
    if (savedPortraitUrl) {
      if (myApInfo.status === 'Đã duyệt') {
        myApprovalDetailHtml = '<div class="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">✓ Ảnh chân dung đã được duyệt làm Thẻ trại' + (myApInfo.reviewer ? (' bởi <b>' + esc(myApInfo.reviewer) + '</b>') : '') + '.</div>';
      } else if (myApInfo.status === 'Yêu cầu tải lại') {
        myApprovalDetailHtml = '<div class="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-[11.5px] space-y-0.5">' +
          '<div class="font-extrabold text-rose-800">⚠️ Ban Tổ chức / Ban Điều hành trại yêu cầu bạn tải lại Ảnh thẻ mới:</div>' +
          (myApInfo.note ? '<div class="font-bold text-rose-700">Lý do: ' + esc(myApInfo.note) + '</div>' : '') +
          '<div class="text-[11px] text-rose-800">👉 Hãy chọn một file ảnh chân dung gốc chính diện rõ mặt (dung lượng <b>từ 300KB đến 15MB</b>) ở mục số 3 rồi bấm nút lưu ngay bên trên.</div>' +
        '</div>';
      } else {
        myApprovalDetailHtml = '<div class="text-amber-800 font-semibold text-[11px]">⏳ Ảnh thẻ của bạn đã lưu bản gốc và đang chờ BTC / Ban Điều hành Tiểu trại duyệt in thẻ.</div>';
      }
    }
    receiptBox.innerHTML = (hasSavedSize || savedPortraitUrl)
      ? ('<div class="space-y-1.5">' +
          '<div class="flex items-center justify-between gap-2 flex-wrap">' +
            '<span class="font-extrabold text-emerald-700">✓ HỒ SƠ ĐÃ GHI NHẬN TRÊN HỆ THỐNG</span>' +
            '<div class="flex items-center gap-1.5 flex-wrap">' +
              (hasSavedSize ? ('<span class="px-2.5 py-0.5 rounded-lg bg-red-700 text-white font-black">Size ' + esc(existingSr.SizeAo) + '</span>') : '<span class="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-900 font-bold">Chưa chọn Size</span>') +
              myPhotoPillHtml +
            '</div>' +
          '</div>' +
          '<div class="text-stone-600 text-[11px]">Cập nhật lúc: <b>' + esc((existingSr && (existingSr.ThoiGianTaiAnh || existingSr.ThoiGianDKSize)) || '') + '</b></div>' +
          myApprovalDetailHtml +
          (!savedPortraitUrl ? '<div class="text-amber-800 font-semibold text-[11px]">👉 Bạn vui lòng tải bổ sung <b>Ảnh chân dung</b> ở mục số 3 để hoàn tất làm Thẻ trại nhé!</div>' : '') +
        '</div>')
      : '<div class="text-amber-900 bg-amber-50 border border-amber-300 rounded-xl p-2.5 font-semibold">⚠ Trạng thái hiện tại: <b>Chưa hoàn tất Size áo &amp; Ảnh thẻ trại</b>. Hãy chọn Size áo, tải lên 1 ảnh chân dung và bấm <b>Xác nhận Size áo &amp; Thẻ trại</b>!</div>';  }

  var manageSec = document.getElementById('shirtRegManageSection');
  var canSeeManageBoard = !isStudent;
  manageSec.classList.toggle('hidden', !canSeeManageBoard);
  if (!canSeeManageBoard) {
    var tbSr = document.getElementById('tbodyShirtRegList');
    if (tbSr) tbSr.innerHTML = '';
    refreshIcons();
    return;
  }
  var btnAdmQuick = document.getElementById('btnAdminQuickShirtMssv');
  if (btnAdmQuick) btnAdmQuick.classList.toggle('hidden', !isAdmin);
  var canApproveAnyHere = canAccessPortraitApprovalModule();
  var btnGoPr = document.getElementById('btnGoPortraitReviewFromShirt');
  if (btnGoPr) btnGoPr.classList.toggle('hidden', !canApproveAnyHere);
  var btnGoPrMail = document.getElementById('btnGoPortraitResultMailFromShirt');
  if (btnGoPrMail) btnGoPrMail.classList.toggle('hidden', !canApproveAnyHere);
  var canMailShirtHere = canSendShirtSizeMail();
  var btnInv = document.getElementById('btnGoMailShirtInvite');
  var btnRem = document.getElementById('btnGoMailShirtRemind');
  if (btnInv) btnInv.classList.toggle('hidden', !canMailShirtHere);
  if (btnRem) btnRem.classList.toggle('hidden', !canMailShirtHere);
  var showShirtActCol = !!(isAdmin || canMailShirtHere || canApproveAnyHere);
  var thAct = document.getElementById('thShirtRegAct');
  if (thAct) thAct.classList.toggle('hidden', !showShirtActCol);

  var selCamp = document.getElementById('fltShirtRegCamp');
  var prevCamp = selCamp.value;
  if (isCampScoped) {
    var visCamps = getVisibleCampsList();
    if (visCamps.length <= 1) {
      var onlyC = visCamps[0];
      selCamp.innerHTML = onlyC ? ('<option value="' + esc(onlyC.MaTrai) + '">' + esc(onlyC.TenTrai) + ' (Tiểu trại phụ trách)</option>') : '<option value="__NONE__">Chưa gán Tiểu trại</option>';
      selCamp.value = onlyC ? onlyC.MaTrai : '__NONE__';
    } else {
      selCamp.innerHTML = '<option value="">Các tiểu trại phụ trách (' + visCamps.length + ')</option>' + visCamps.map(function (c) {
        return '<option value="' + c.MaTrai + '" ' + (c.MaTrai === prevCamp ? 'selected' : '') + '>' + esc(c.TenTrai) + '</option>';
      }).join('');
    }
  } else {
    selCamp.innerHTML = '<option value="">Tất cả 15 Tiểu trại</option>' + DB.camps.map(function (c) {
      return '<option value="' + c.MaTrai + '" ' + (c.MaTrai === prevCamp ? 'selected' : '') + '>' + esc(c.TenTrai) + '</option>';
    }).join('');
  }
  var selSz = document.getElementById('fltShirtRegSize');
  var prevSz = selSz.value;
  selSz.innerHTML = '<option value="">Tất cả Size</option>' + sizes.map(function (sz) {
    return '<option value="' + esc(sz) + '" ' + (sz === prevSz ? 'selected' : '') + '>Size ' + esc(sz) + '</option>';
  }).join('');

  var scopedCampers = DB.regs.filter(function (r) {
    return canUserViewCamp(r.MaTrai);
  });
  var doneSizeCount = 0;
  var donePhotoCount = 0;
  var missingAnyCount = 0;
  scopedCampers.forEach(function (r) {
    var sr = getShirtRegRecordForCamper(r, DB);
    var hasS = !!(sr && sr.SizeAo) || !!r.SizeAo;
    var hasP = !!getCamperPortraitUrl(sr || r, DB);
    if (hasS) doneSizeCount++;
    if (hasP) donePhotoCount++;
    if (!hasS || !hasP) missingAnyCount++;
  });
  document.getElementById('kpiShirtTotalCampers').innerText = scopedCampers.length;
  document.getElementById('kpiShirtRegistered').innerText = doneSizeCount;
  var elPhCnt = document.getElementById('kpiShirtPhotoUploaded');
  if (elPhCnt) elPhCnt.innerText = donePhotoCount;
  document.getElementById('kpiShirtMissing').innerText = missingAnyCount;
  var elMissDet = document.getElementById('lblKpiShirtMissingDetail');
  if (elMissDet) {
    elMissDet.innerText = 'Thiếu Size: ' + (scopedCampers.length - doneSizeCount) + ' • Thiếu Ảnh: ' + (scopedCampers.length - donePhotoCount);
  }

  var campFlt = selCamp.value;
  var stFlt = document.getElementById('fltShirtRegStatus').value || 'all';
  var szFlt = selSz.value;
  var q = String(document.getElementById('fltShirtRegQuery').value || '').trim().toLowerCase();
  var filtered = scopedCampers.filter(function (r) {
    if (campFlt && r.MaTrai !== campFlt) return false;
    var sr = getShirtRegRecordForCamper(r, DB);
    var hasS = !!(sr && sr.SizeAo) || !!r.SizeAo;
    var hasP = !!getCamperPortraitUrl(sr || r, DB);
    var apSt = getPortraitApprovalInfo_(sr || r, DB).status;
    if (stFlt === 'pending_review' && !(hasP && apSt === 'Chờ duyệt')) return false;
    if (stFlt === 'approved_photo' && !(hasP && apSt === 'Đã duyệt')) return false;
    if (stFlt === 'rejected_photo' && !(hasP && apSt === 'Yêu cầu tải lại')) return false;
    if (stFlt === 'missing_any' && (hasS && hasP && apSt !== 'Yêu cầu tải lại')) return false;
    if (stFlt === 'missing' && hasS) return false;
    if (stFlt === 'missing_photo' && hasP) return false;
    if (stFlt === 'done_both' && !(hasS && hasP)) return false;
    if (stFlt === 'done' && !hasS) return false;
    if (szFlt && ((sr && sr.SizeAo) || r.SizeAo) !== szFlt) return false;
    if (q) {
      var hay = (r.MSSV + ' ' + normMssvClient(r.MSSV) + ' ' + r.HoTen + ' ' + (r.SDT || '') + ' ' + (r.PhongO || '') + ' ' + (r.Email || '')).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  var campMap = {};
  DB.camps.forEach(function (c) { campMap[c.MaTrai] = c; });

  var pageLimit = APP.expandFullTable.shirtreg ? filtered.length : 60;
  var visibleRows = filtered.slice(0, pageLimit);
  var colSpanTotal = showShirtActCol ? 12 : 11;

  var rowsHtml = visibleRows.map(function (r, idx) {
    var sr = getShirtRegRecordForCamper(r, DB);
    var szVal = (sr && sr.SizeAo) || r.SizeAo || '';
    var pUrl = getCamperPortraitUrl(sr || r, DB);
    var cObj = campMap[r.MaTrai] || {};
    var rowApInfo = getPortraitApprovalInfo_(sr || r, DB);
    var rowSzInfo = getCamperPortraitSizeInfo_(sr || r, DB);
    var mailScopeInfo = canMailShirtHere ? getMailScopedCampsInfo() : { isGlobal: false, codes: [] };
    var canMailThisRow = canMailShirtHere && (mailScopeInfo.isGlobal || mailScopeInfo.codes.indexOf(r.MaTrai) !== -1);
    var canApproveThisRow = canUserApproveCamperPortrait(r.MaTrai);
    var actBtns = [];
    var rowKey = r.MSSV || r.Email;
    if (isAdmin) {
      actBtns.push('<button type="button" onclick="openAdminQuickShirtModal(\'' + esc(rowKey) + '\')" class="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-800 font-bold">' + (szVal || pUrl ? 'Sửa Size/Ảnh' : '+ Nhập') + '</button>');
    }
    if (canApproveThisRow && pUrl && (rowApInfo.status === 'Đã duyệt' || rowApInfo.status === 'Yêu cầu tải lại')) {
      actBtns.push('<button type="button" onclick="sendSinglePortraitReviewMail(\'' + esc(rowKey) + '\', false)" class="px-2 py-1 rounded-lg ' + (rowApInfo.status === 'Yêu cầu tải lại' ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200') + ' font-bold" title="' + esc(rowApInfo.mailStatus ? (rowApInfo.mailStatus + ' • Bấm để gửi lại') : 'Gửi email thông báo kết quả duyệt/từ chối ảnh thẻ') + '">📧 ' + (rowApInfo.status === 'Yêu cầu tải lại' ? 'Mail Từ chối' : 'Mail Duyệt') + '</button>');
    }
    if (canMailThisRow) {
      var needRem = (!szVal || !pUrl);
      actBtns.push('<button type="button" onclick="sendSingleCamperShirtMail(\'' + esc(rowKey) + '\', \'' + (needRem ? 'remind' : 'invite') + '\')" class="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold">' + (needRem ? '⏰ Nhắc' : '📧 Mời ĐK') + '</button>');
    }
    var actTd = showShirtActCol ? ('<td data-label="Thao tác" class="py-2 px-2.5 text-center whitespace-nowrap space-x-1 mob-actions-wrap">' + (actBtns.join('') || '<span class="text-stone-300">—</span>') + '</td>') : '';
    var miniApBadge = '';
    if (pUrl) {
      if (rowApInfo.status === 'Đã duyệt') {
        miniApBadge = '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9.5px] font-extrabold">✓ Đã duyệt</span>';
      } else if (rowApInfo.status === 'Yêu cầu tải lại') {
        miniApBadge = '<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[9.5px] font-extrabold" title="' + esc(rowApInfo.note || '') + '">✕ Tải lại</span>';
      } else {
        miniApBadge = '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[9.5px] font-extrabold">⏳ Chờ duyệt</span>';
      }
    }
    var photoCellHtml = pUrl
      ? ('<div class="inline-flex flex-col items-center gap-1">' +
          '<button type="button" onclick="openCamperPortraitModal(\'' + esc(rowKey) + '\')" class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 font-extrabold text-[10.5px]">' +
            '<span class="w-6 h-7 rounded overflow-hidden inline-block border border-sky-300 shrink-0">' + resolveDisplayPortraitImgHtml_(pUrl, r.HoTen, 'w-full h-full object-cover') + '</span>' +
            '<span>' + (canUserApproveCamperPortrait(r.MaTrai) && rowApInfo.status === 'Chờ duyệt' ? 'Xem / Duyệt' : 'Xem ảnh') + '</span>' +
          '</button>' +
          miniApBadge +
        '</div>')
      : ('<button type="button" onclick="openCamperPortraitModal(\'' + esc(rowKey) + '\')" class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">Thiếu ảnh</button>');

    var statusPillHtml = (szVal && pUrl)
      ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">✓ Đủ Size &amp; Ảnh</span>'
      : (szVal
        ? '<span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-extrabold">Thiếu ảnh thẻ</span>'
        : '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-red-800 text-[10px] font-extrabold">Chưa ĐK Size</span>');

    return '<tr class="hover:bg-stone-50">' +
      '<td data-label="STT" class="py-2 px-2.5">' + (idx + 1) + '</td>' +
      '<td data-label="Tiểu trại" class="py-2 px-2.5"><span class="px-2 py-0.5 rounded text-white font-extrabold text-[11px]" style="background:' + esc(cObj.MaMauAo || '#b91c1c') + '">' + esc(r.MaTrai) + '</span></td>' +
      '<td data-label="MSSV" class="py-2 px-2.5 font-bold text-slate-900 whitespace-nowrap">' + esc(r.MSSV) + '</td>' +
      '<td data-label="Họ và tên" class="py-2 px-2.5 font-bold text-slate-800">' + esc(r.HoTen) + '</td>' +
      '<td data-label="Giới tính" class="py-2 px-2.5 text-center">' + esc(r.GioiTinh) + '</td>' +
      '<td data-label="SĐT / Phòng" class="py-2 px-2.5 whitespace-nowrap text-stone-600">' + esc([r.SDT, r.PhongO].filter(Boolean).join(' • ') || '-') + '</td>' +
      '<td data-label="Ảnh Thẻ trại" class="py-2 px-2.5 text-center">' + photoCellHtml + '</td>' +
      '<td data-label="Dung lượng ảnh" class="py-2 px-2.5 text-center whitespace-nowrap">' +
        (!pUrl
          ? '<span class="text-stone-300">—</span>'
          : (rowSzInfo.kb > 0
            ? ('<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-extrabold ' +
                (rowSzInfo.isUnderMin
                  ? 'bg-amber-100 text-amber-900 border border-amber-300" title="Ảnh dưới 300KB — có nguy cơ mờ khi in Thẻ trại">'
                  : 'bg-sky-50 text-sky-900 border border-sky-200" title="Dung lượng file ảnh gốc">') +
                esc(rowSzInfo.label) + '</span>')
            : '<span class="text-stone-400 text-[10.5px] font-semibold">...</span>')) +
      '</td>' +
      '<td data-label="Size áo" class="py-2 px-2.5 text-center font-black ' + (szVal ? 'text-red-700 text-sm' : 'text-stone-400') + '">' + (szVal ? esc(szVal) : '—') + '</td>' +
      '<td data-label="Trạng thái" class="py-2 px-2.5 text-center">' + statusPillHtml + '</td>' +
      '<td data-label="Cập nhật lúc" class="py-2 px-2.5 text-stone-500 whitespace-nowrap">' + esc((sr && (sr.ThoiGianTaiAnh || sr.ThoiGianDKSize)) || 'Chưa ghi nhận') + '</td>' +
      actTd +
    '</tr>';
  }).join('');

  if (filtered.length > pageLimit) {
    rowsHtml += '<tr><td colspan="' + colSpanTotal + '" class="py-3 text-center bg-amber-50/70">' +
      '<button type="button" onclick="APP.expandFullTable.shirtreg=true; renderShirtRegModule();" class="px-4 py-2 rounded-xl bg-white hover:bg-amber-100 text-red-800 border border-amber-300 font-extrabold text-xs shadow-2xs">' +
        '👇 Xem đầy đủ tất cả ' + filtered.length + ' Trại sinh (đang hiển thị 60 dòng đầu để tải siêu nhanh)' +
      '</button></td></tr>';
  }

  document.getElementById('tbodyShirtRegList').innerHTML = filtered.length
    ? rowsHtml
    : ('<tr><td colspan="' + colSpanTotal + '" class="py-6 text-center text-stone-400">Không có Trại sinh nào khớp bộ lọc.</td></tr>');
  refreshIcons();
}

function upsertCamperShirtRegLocal(reg, chosenSize, noteStr, actorName, isAdminOverride, optPortraitUrl, optSizeKB) {
  if (!Array.isArray(DB.shirtRegs)) DB.shirtRegs = [];
  var camp = DB.camps.find(function (c) {
    return c.MaTrai === reg.MaTrai;
  }) || {};
  var mk = normMssvClient(reg.MSSV);
  var ek = String(reg.Email || '').toLowerCase();
  var idx = DB.shirtRegs.findIndex(function (sr) {
    return mk && normMssvClient(sr.MSSV) === mk || ek && String(sr.Email || '').toLowerCase() === ek;
  });
  var t = nowVNStr();
  if (idx >= 0) {
    var prev = DB.shirtRegs[idx];
    var finalSz = chosenSize || prev.SizeAo || '';
    var nextSwitch = (finalSz && prev.SizeAo && prev.SizeAo !== finalSz && !isAdminOverride)
      ? (Number(prev.SoLanDoiSize) || 0) + 1
      : (Number(prev.SoLanDoiSize) || 0);
    DB.shirtRegs[idx] = Object.assign({}, prev, {
      MSSV: reg.MSSV,
      Email: reg.Email,
      HoTen: reg.HoTen,
      GioiTinh: reg.GioiTinh,
      SDT: reg.SDT || '',
      PhongO: reg.PhongO || '',
      MaTrai: reg.MaTrai,
      TenTrai: camp.TenTrai || reg.MaTrai,
      MauAo: camp.MauAo || '',
      SizeAo: finalSz,
      ThoiGianDKSize: (finalSz && finalSz !== prev.SizeAo) || !prev.ThoiGianDKSize ? t : prev.ThoiGianDKSize,
      SoLanDoiSize: nextSwitch,
      NguoiCapNhat: actorName || 'Trại sinh',
      GhiChu: noteStr || '',
      LinkAnhChanDung: optPortraitUrl || prev.LinkAnhChanDung || reg.LinkAnhChanDung || '',
      ThoiGianTaiAnh: optPortraitUrl ? t : (prev.ThoiGianTaiAnh || ''),
      DungLuongAnhKB: optSizeKB ? Number(optSizeKB) : (Number(prev.DungLuongAnhKB) || Number(reg.DungLuongAnhKB) || 0),
      TrangThaiDuyetAnh: optPortraitUrl ? (isAdminOverride ? 'Đã duyệt' : 'Chờ duyệt') : (prev.TrangThaiDuyetAnh || (prev.LinkAnhChanDung ? 'Chờ duyệt' : '')),
      NguoiDuyetAnh: optPortraitUrl ? (isAdminOverride ? ((actorName || 'Admin') + ' (Admin)') : '') : (prev.NguoiDuyetAnh || ''),
      ThoiGianDuyetAnh: optPortraitUrl ? (isAdminOverride ? t : '') : (prev.ThoiGianDuyetAnh || ''),
      GhiChuDuyetAnh: optPortraitUrl ? '' : (prev.GhiChuDuyetAnh || ''),
      TrangThaiMailDuyetAnh: optPortraitUrl ? '' : (prev.TrangThaiMailDuyetAnh || ''),
      ThoiGianMailDuyetAnh: optPortraitUrl ? '' : (prev.ThoiGianMailDuyetAnh || '')
    });
  } else {
    var initLink = optPortraitUrl || reg.LinkAnhChanDung || '';
    DB.shirtRegs.push({
      MSSV: reg.MSSV,
      Email: reg.Email,
      HoTen: reg.HoTen,
      GioiTinh: reg.GioiTinh,
      SDT: reg.SDT || '',
      PhongO: reg.PhongO || '',
      MaTrai: reg.MaTrai,
      TenTrai: camp.TenTrai || reg.MaTrai,
      MauAo: camp.MauAo || '',
      SizeAo: chosenSize || '',
      ThoiGianDKSize: chosenSize ? t : '',
      SoLanDoiSize: 0,
      NguoiCapNhat: actorName || 'Trại sinh',
      GhiChu: noteStr || '',
      LinkAnhChanDung: initLink,
      ThoiGianTaiAnh: optPortraitUrl ? t : (reg.ThoiGianTaiAnh || ''),
      DungLuongAnhKB: optSizeKB ? Number(optSizeKB) : (Number(reg.DungLuongAnhKB) || 0),
      TrangThaiDuyetAnh: initLink ? (isAdminOverride ? 'Đã duyệt' : 'Chờ duyệt') : '',
      NguoiDuyetAnh: (initLink && isAdminOverride) ? ((actorName || 'Admin') + ' (Admin)') : '',
      ThoiGianDuyetAnh: (initLink && isAdminOverride) ? t : '',
      GhiChuDuyetAnh: '',
      TrangThaiMailDuyetAnh: '',
      ThoiGianMailDuyetAnh: ''
    });
  }
  syncClientShirtRegsToMainRegs(DB);
}

function submitMyShirtRegistration() {
  var _getActiveCamperForSh2 = getActiveCamperForShirtPortal(),
    reg = _getActiveCamperForSh2.reg;
  if (!reg) {
    showToast('Vui lòng đăng ký Tiểu trại trước khi chọn Size áo & tải Ảnh thẻ trại!', 'error');
    return;
  }
  var chosenSize = String(SELECTED_SHIRT_SIZE_PICK || '').trim().toUpperCase();
  var pendingPhoto = PENDING_CAMPER_PORTRAIT_DATA_URL || '';
  var pendingMeta = PENDING_CAMPER_PORTRAIT_META || null;
  if (!chosenSize && !pendingPhoto) {
    showToast('Vui lòng chọn Size áo hoặc tải lên Ảnh chân dung!', 'error');
    return;
  }
  var existingSr = getShirtRegRecordForCamper(reg, DB);
  var isAdmin = isAdminUser();
  var noteStr = String((document.getElementById('inpShirtRegNote') || {}).value || '').trim();
  if (!isAdmin && existingSr && existingSr.SizeAo === chosenSize && !pendingPhoto && String(existingSr.GhiChu || '') === noteStr) {
    showToast('Hồ sơ đã ghi nhận Size ' + chosenSize + '. Nếu muốn cập nhật Ảnh thẻ trại, hãy bấm "Chọn / Chụp ảnh chân dung" trước!', 'info');
    return;
  }
  var actor = APP.user ? APP.user.fullName || APP.user.username : reg.HoTen;
  var camp = DB.camps.find(function (c) {
    return c.MaTrai === reg.MaTrai;
  }) || {};

  if (isGasRuntime()) {
    // Không chèn chuỗi base64 ảnh gốc (lên tới 15MB) vào DB/localStorage để tránh tràn bộ nhớ trình duyệt, nhưng ghi lại ngay dung lượng ảnh lúc tải lên!
    upsertCamperShirtRegLocal(reg, chosenSize, noteStr, actor, isAdmin, '', pendingMeta ? pendingMeta.kb : 0);
    var btn = document.getElementById('btnSubmitMyShirtReg');
    if (btn) {
      btn.disabled = true;
      var szTag = pendingMeta && pendingMeta.sizeLabel ? (' (' + pendingMeta.sizeLabel + ')') : '';
      btn.innerText = pendingPhoto ? ('Đang tải file ảnh gốc' + szTag + ' lên Drive...') : 'Đang lưu đăng ký...';
    }
    google.script.run.withSuccessHandler(function (res) {
      if (res && res.success === false) {
        if (btn) btn.disabled = false;
        renderCurrentAndGlobal();
        showToast(res.message || 'Không thể lưu hồ sơ Size áo - Thẻ trại!', 'error');
        return;
      }
      PENDING_CAMPER_PORTRAIT_DATA_URL = '';
      PENDING_CAMPER_PORTRAIT_META = null;
      revokePortraitBlobUrl_('camper');
      var fInp = document.getElementById('inpCamperPortraitFile');
      if (fInp) fInp.value = '';
      if (res && res.success) applyLoadedGasDb(res);
      renderCurrentAndGlobal();
      showToast((res && res.message) || ('Đã lưu đăng ký Size ' + chosenSize + ' & Thẻ trại thành công!'));
    }).withFailureHandler(function (err) {
      if (btn) btn.disabled = false;
      renderCurrentAndGlobal();
      showToast('Lỗi kết nối máy chủ khi tải lên: ' + (err && err.message ? err.message : err), 'error');
    }).submitCamperShirtSizeGas(JSON.stringify({
      MSSV: reg.MSSV,
      Email: reg.Email,
      HoTen: reg.HoTen,
      GioiTinh: reg.GioiTinh,
      SDT: reg.SDT || '',
      PhongO: reg.PhongO || '',
      MaTrai: reg.MaTrai,
      TenTrai: camp.TenTrai || reg.MaTrai,
      MauAo: camp.MauAo || '',
      SizeAo: chosenSize,
      photoDataUrl: pendingPhoto,
      photoOrigName: pendingMeta ? pendingMeta.origName : '',
      photoMimeType: pendingMeta ? pendingMeta.mimeType : '',
      photoSizeBytes: pendingMeta ? pendingMeta.sizeBytes : 0,
      photoSizeKB: pendingMeta ? pendingMeta.kb : 0,
      GhiChu: noteStr,
      NguoiCapNhat: actor,
      isAdminOverride: isAdmin,
      _userCtx: buildClientUserContext()
    }));
    return;
  }

  var localPreviewRef = (pendingMeta && pendingMeta.previewUrl) ? pendingMeta.previewUrl : pendingPhoto;
  upsertCamperShirtRegLocal(reg, chosenSize, noteStr, actor, isAdmin, localPreviewRef, pendingMeta ? pendingMeta.kb : 0);
  PENDING_CAMPER_PORTRAIT_DATA_URL = '';
  PENDING_CAMPER_PORTRAIT_META = null;
  persistDb();
  renderCurrentAndGlobal();
  showToast('Đã lưu Size ' + chosenSize + (pendingPhoto ? ' & File gốc Ảnh chân dung Thẻ trại' : '') + ' cho ' + reg.HoTen + ' (' + reg.MSSV + ')!');
}

function handleAdminModalPortraitSelected(inputEl) {
  var file = inputEl && inputEl.files && inputEl.files[0];
  if (!file) return;
  if (!isSupportedPortraitImageFile_(file) || file.size < PORTRAIT_MIN_FILE_BYTES || file.size > PORTRAIT_MAX_FILE_BYTES) {
    readOriginalPortraitFileToDataUrl_(file, 'admin', function () {});
    inputEl.value = '';
    return;
  }
  readOriginalPortraitFileToDataUrl_(file, 'admin', function (dataUrl, meta) {
    PENDING_ADMIN_PORTRAIT_DATA_URL = dataUrl;
    PENDING_ADMIN_PORTRAIT_META = meta;
    var pv = document.getElementById('adminModalPortraitPreview');
    if (pv) {
      var dimTxt = (meta.width && meta.height) ? (' • ' + meta.width + '×' + meta.height + ' px') : '';
      var thumbHtml = meta.previewUnsupported
        ? '<div class="w-16 h-20 rounded-lg border border-red-300 bg-blue-50 text-blue-800 flex flex-col items-center justify-center text-[9px] font-extrabold p-1 text-center">FILE GỐC<br>' + esc(meta.sizeLabel) + '</div>'
        : '<img src="' + esc(meta.previewUrl || dataUrl) + '" alt="Ảnh mới" class="w-16 h-20 object-cover rounded-lg border border-red-300">';
      pv.innerHTML = thumbHtml + ' <span class="text-emerald-700 font-bold">Đã nạp file ảnh gốc (' + esc(meta.sizeLabel) + dimTxt + ') — giữ nguyên 100% độ phân giải</span>';
    }
  });
}
window.handleAdminModalPortraitSelected = handleAdminModalPortraitSelected;

function openAdminQuickShirtModal() {
  var prefillKey = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : '';
  if (!isAdminUser()) {
    showToast('Chỉ Admin mới có quyền cập nhật hộ Size áo & Ảnh thẻ theo MSSV!', 'error');
    return;
  }
  PENDING_ADMIN_PORTRAIT_DATA_URL = '';
  PENDING_ADMIN_PORTRAIT_META = null;
  revokePortraitBlobUrl_('admin');
  var sizes = getShirtSizes();
  var foundReg = prefillKey ? DB.regs.find(function (r) {
    return normMssvClient(r.MSSV) === normMssvClient(prefillKey) || r.Email === prefillKey;
  }) : null;
  var curSr = foundReg ? getShirtRegRecordForCamper(foundReg, DB) : null;
  var curSz = (curSr && curSr.SizeAo) ? curSr.SizeAo : (sizes.indexOf('L') !== -1 ? 'L' : sizes[0]);
  var curPhoto = foundReg ? getCamperPortraitUrl(curSr || foundReg, DB) : '';
  openModal(
    'Admin Cập nhật Size áo & Ảnh chân dung Thẻ trại',
    '<div class="space-y-3 text-xs">' +
      '<div>' +
        '<label class="block font-bold text-slate-800 mb-1">Chọn hoặc nhập MSSV Trại sinh (đã có trong Danh sách Trại sinh)</label>' +
        '<input type="text" id="inpAdminShirtMssv" value="' + esc(foundReg ? foundReg.MSSV : prefillKey) + '" placeholder="Nhập MSSV..." class="w-full border border-stone-300 rounded-xl px-3 py-2 font-bold">' +
      '</div>' +
      '<div>' +
        '<label class="block font-bold text-slate-800 mb-1">Size áo xác nhận</label>' +
        '<select id="selAdminShirtSize" class="w-full border border-stone-300 rounded-xl px-3 py-2 font-extrabold text-red-800 bg-white">' +
          sizes.map(function (sz) {
            return '<option value="' + esc(sz) + '" ' + (sz === curSz ? 'selected' : '') + '>Size ' + esc(sz) + '</option>';
          }).join('') +
        '</select>' +
      '</div>' +
      '<div class="p-3 rounded-xl bg-rose-50/60 border border-rose-200 space-y-2">' +
        '<label class="block font-bold text-red-900">Tải lên / Cập nhật File gốc Ảnh chân dung Thẻ trại (từ 300KB đến 15MB, không nén)</label>' +
        '<input type="file" accept="image/*,.heic,.heif,.tif,.tiff" onchange="handleAdminModalPortraitSelected(this)" class="w-full text-xs">' +
        '<div id="adminModalPortraitPreview" class="flex items-center gap-2 text-[11px] text-stone-600">' +
          (curPhoto ? (resolveDisplayPortraitImgHtml_(curPhoto, '', 'w-14 h-18 object-cover rounded-lg border border-stone-300') + '<span>Đã có file ảnh chân dung gốc trên Drive' + (foundReg && getCamperPortraitSizeInfo_(curSr || foundReg, DB).label ? (' (' + esc(getCamperPortraitSizeInfo_(curSr || foundReg, DB).label) + ')') : '') + '</span>') : '<span>Chưa có ảnh chân dung (Hỗ trợ JPG, PNG, HEIC, WEBP... dung lượng từ 300KB đến 15MB)</span>') +
        '</div>' +
      '</div>' +
      '<div>' +
        '<label class="block font-bold text-slate-800 mb-1">Ghi chú</label>' +
        '<input type="text" id="inpAdminShirtNote" value="' + esc(curSr ? curSr.GhiChu : '') + '" placeholder="VD: Admin xác nhận trực tiếp..." class="w-full border border-stone-300 rounded-xl px-3 py-2">' +
      '</div>' +
    '</div>',
    '<button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-bold">Hủy</button>' +
    '<button type="button" id="btnAdminSaveShirtModal" onclick="saveAdminQuickShirtModal()" class="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold">Lưu Size áo &amp; Ảnh gốc</button>'
  );
}

function saveAdminQuickShirtModal() {
  if (!isAdminUser()) return;
  var rawMssv = String(document.getElementById('inpAdminShirtMssv').value || '').trim();
  var sz = document.getElementById('selAdminShirtSize').value;
  var note = String(document.getElementById('inpAdminShirtNote').value || '').trim();
  var mk = normMssvClient(rawMssv);
  var reg = DB.regs.find(function (r) {
    return mk && normMssvClient(r.MSSV) === mk || String(r.Email || '').toLowerCase() === rawMssv.toLowerCase();
  });
  if (!reg) {
    showToast('Không tìm thấy MSSV này trong Danh sách Trại sinh! Sinh viên cần đăng ký Tiểu trại trước.', 'error');
    return;
  }
  var camp = DB.camps.find(function (c) { return c.MaTrai === reg.MaTrai; }) || {};
  var newPhoto = PENDING_ADMIN_PORTRAIT_DATA_URL || '';
  var newMeta = PENDING_ADMIN_PORTRAIT_META || null;

  if (isGasRuntime()) {
    upsertCamperShirtRegLocal(reg, sz, note, 'Admin', true, '', newMeta ? newMeta.kb : 0);
    var bSave = document.getElementById('btnAdminSaveShirtModal');
    if (bSave) {
      bSave.disabled = true;
      var sLbl = newMeta && newMeta.sizeLabel ? (' (' + newMeta.sizeLabel + ')') : '';
      bSave.innerText = newPhoto ? ('Đang tải ảnh gốc' + sLbl + '...') : 'Đang lưu...';
    }
    google.script.run.withSuccessHandler(function (res) {
      if (res && res.success === false) {
        if (bSave) {
          bSave.disabled = false;
          bSave.innerText = 'Lưu Size áo & Ảnh gốc';
        }
        showToast(res.message || 'Không thể lưu ảnh chân dung lên Google Drive!', 'error');
        return;
      }
      PENDING_ADMIN_PORTRAIT_DATA_URL = '';
      PENDING_ADMIN_PORTRAIT_META = null;
      revokePortraitBlobUrl_('admin');
      if (res && res.success) applyLoadedGasDb(res);
      closeModal();
      renderCurrentAndGlobal();
      showToast((res && res.message) || ('Đã lưu Size ' + sz + ' cho ' + reg.HoTen + '!'));
    }).withFailureHandler(function (err) {
      if (bSave) {
        bSave.disabled = false;
        bSave.innerText = 'Lưu Size áo & Ảnh gốc';
      }
      showToast('Lỗi kết nối khi tải file ảnh gốc lên Drive: ' + (err && err.message ? err.message : err), 'error');
    }).submitCamperShirtSizeGas(JSON.stringify({
      MSSV: reg.MSSV,
      Email: reg.Email,
      HoTen: reg.HoTen,
      GioiTinh: reg.GioiTinh,
      SDT: reg.SDT || '',
      PhongO: reg.PhongO || '',
      MaTrai: reg.MaTrai,
      TenTrai: camp.TenTrai || reg.MaTrai,
      MauAo: camp.MauAo || '',
      SizeAo: sz,
      photoDataUrl: newPhoto,
      photoOrigName: newMeta ? newMeta.origName : '',
      photoMimeType: newMeta ? newMeta.mimeType : '',
      photoSizeBytes: newMeta ? newMeta.sizeBytes : 0,
      photoSizeKB: newMeta ? newMeta.kb : 0,
      GhiChu: note,
      NguoiCapNhat: 'Admin',
      isAdminOverride: true,
      _userCtx: buildClientUserContext()
    }));
    return;
  }

  var localRef = (newMeta && newMeta.previewUrl) ? newMeta.previewUrl : newPhoto;
  upsertCamperShirtRegLocal(reg, sz, note, 'Admin', true, localRef, newMeta ? newMeta.kb : 0);
  PENDING_ADMIN_PORTRAIT_DATA_URL = '';
  PENDING_ADMIN_PORTRAIT_META = null;
  persistDb();
  closeModal();
  renderCurrentAndGlobal();
  showToast('Đã lưu Size ' + sz + (newPhoto ? ' & Ảnh thẻ gốc' : '') + ' cho Trại sinh ' + reg.HoTen + ' (' + reg.MSSV + ')!');
}

function exportShirtRegSheetExcel() {
  syncClientShirtRegsToMainRegs(DB);
  var scopedRegs = DB.regs.filter(function (r) {
    return canUserViewCamp(r.MaTrai);
  });
  var campMap = {};
  DB.camps.forEach(function (c) {
    campMap[c.MaTrai] = c;
  });
  var doneRows = [];
  var missingRows = [];
  scopedRegs.forEach(function (r) {
    var sr = getShirtRegRecordForCamper(r, DB);
    var szVal = (sr && sr.SizeAo) || r.SizeAo || '';
    var pInfo = getOriginalPortraitDriveUrls_(sr || r, DB);
    var pUrl = pInfo.rawUrl;
    var cObj = campMap[r.MaTrai] || {};
    if (szVal && pUrl) {
      var cleanViewUrl = pInfo.fileId
        ? pInfo.viewUrl
        : ((pUrl.indexOf('data:') === 0 || pUrl.indexOf('blob:') === 0) ? '[Ảnh xem trước trên trình duyệt]' : pUrl);
      var cleanDownloadUrl = pInfo.fileId
        ? pInfo.downloadUrl
        : ((pUrl.indexOf('data:') === 0 || pUrl.indexOf('blob:') === 0) ? '' : pUrl);
      doneRows.push({
        'STT': doneRows.length + 1,
        'Mã Trại': r.MaTrai,
        'Tiểu trại': cObj.TenTrai || r.MaTrai,
        'MSSV': r.MSSV,
        'Họ và tên': r.HoTen,
        'Giới tính': r.GioiTinh,
        'Số điện thoại': r.SDT || '',
        'Phòng KTX': r.PhongO || '',
        'Màu áo': cObj.MauAo || '',
        'Size áo ĐK': szVal,
        'Dung lượng Ảnh thẻ': getCamperPortraitSizeInfo_(sr || r, DB).label || 'Chưa đo',
        'Trạng thái duyệt Ảnh thẻ': getPortraitApprovalInfo_(sr || r, DB).status || 'Chờ duyệt',
        'Người duyệt Ảnh': getPortraitApprovalInfo_(sr || r, DB).reviewer || '',
        'Ghi chú duyệt Ảnh': getPortraitApprovalInfo_(sr || r, DB).note || '',
        'Mail kết quả duyệt Ảnh': getPortraitApprovalInfo_(sr || r, DB).mailStatus || 'Chưa gửi',
        'Link Ảnh gốc Thẻ trại (Drive)': cleanViewUrl,
        'Link Tải trực tiếp File gốc': cleanDownloadUrl,
        'Thời gian cập nhật': (sr && (sr.ThoiGianTaiAnh || sr.ThoiGianDKSize)) || '',
        'Ghi chú': (sr && sr.GhiChu) || ''
      });
    } else {
      missingRows.push({
        'STT': missingRows.length + 1,
        'Mã Trại': r.MaTrai,
        'Tiểu trại': cObj.TenTrai || r.MaTrai,
        'MSSV': r.MSSV,
        'Họ và tên': r.HoTen,
        'Giới tính': r.GioiTinh,
        'Số điện thoại': r.SDT || '',
        'Phòng KTX': r.PhongO || '',
        'Email': r.Email,
        'Size áo hiện tại': szVal || 'Chưa ĐK Size',
        'Ảnh chân dung Thẻ trại': pUrl ? 'Đã tải ảnh' : 'Chưa tải ảnh',
        'Trạng thái cần nhắc': (!szVal && !pUrl) ? 'Thiếu cả Size áo & Ảnh thẻ' : (!szVal ? 'Thiếu Size áo' : 'Thiếu Ảnh chân dung')
      });
    }
  });
  downloadExcelWorkbook([{
    name: 'DaDu_SizeAo_AnhThe',
    rows: doneRows
  }, {
    name: 'Thieu_SizeAo_Hoac_AnhThe',
    rows: missingRows
  }], 'Bang_DangKySizeAo_TheTrai_2027.xlsx');
}
function setCampsViewMode(mode) {
  var allowMap = canAccessCampsCourtyardMap();
  if (mode === 'map' && !allowMap) {
    showToast('Phần Sơ đồ Sân trại KTX chỉ dành cho Admin!', 'error');
    mode = 'staff';
  }
  APP.campsViewMode = mode;
  document.getElementById('campsStaffView').classList.toggle('hidden', mode !== 'staff');
  var mapViewEl = document.getElementById('campsMapView');
  if (mapViewEl) mapViewEl.classList.toggle('hidden', !allowMap || mode !== 'map');
  document.getElementById('campsTableView').classList.toggle('hidden', mode !== 'table');
  document.getElementById('btnViewCampsStaff').className = 'px-3 py-1.5 rounded-lg ' + (mode === 'staff' ? 'bg-white text-red-800 shadow-sm font-bold' : 'text-stone-600');
  var btnMapEl = document.getElementById('btnViewCampsMap');
  if (btnMapEl) {
    btnMapEl.className = 'px-3 py-1.5 rounded-lg ' + (mode === 'map' ? 'bg-white text-red-800 shadow-sm font-bold' : 'text-stone-600') + (allowMap ? '' : ' hidden');
  }
  var btnTblEl = document.getElementById('btnViewCampsTable');
  if (btnTblEl) {
    btnTblEl.innerText = allowMap ? '3. Bảng tổng hợp & Zalo' : '2. Bảng tổng hợp & Zalo';
    btnTblEl.className = 'px-3 py-1.5 rounded-lg ' + (mode === 'table' ? 'bg-white text-red-800 shadow-sm font-bold' : 'text-stone-600');
  }
}
function buildCampAssignmentSummaryHtml(c, rk, memberCount) {
  var btcArr = formatCampBtcList(c);
  var tpArr = formatCampDeputiesList(c);
  var ttPhone = getCampLeaderPhone(c);
  return "\n    <div class=\"space-y-3.5\">\n      <div class=\"grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center\">\n        <div class=\"p-3 rounded-2xl bg-amber-50 border border-amber-200\"><div class=\"text-[11px] text-stone-500\">X\u1EBFp h\u1EA1ng<\/div><div class=\"text-lg font-black text-amber-700\">#".concat(rk.rank, "<\/div><\/div>\n        <div class=\"p-3 rounded-2xl bg-red-50 border border-red-200\"><div class=\"text-[11px] text-stone-500\">T\u1ED5ng \u0111i\u1EC3m<\/div><div class=\"text-lg font-black text-red-700\">").concat(rk.total, "<\/div><\/div>\n        <div class=\"p-3 rounded-2xl bg-blue-50 border border-blue-200\"><div class=\"text-[11px] text-stone-500\">Tr\u1EA1i sinh \u0110K<\/div><div class=\"text-lg font-black text-blue-700\">").concat(memberCount, "/").concat(c.MaxNam + c.MaxNu, "<\/div><\/div>\n        <div class=\"p-3 rounded-2xl bg-stone-50 border border-stone-200\"><div class=\"text-[11px] text-stone-500\">M\xE0u \xE1o<\/div><div class=\"text-base font-extrabold\" style=\"color:").concat(esc(c.MaMauAo), "\">").concat(esc(c.MauAo), "<\/div><\/div>\n        <div class=\"col-span-2 sm:col-span-1 p-3 rounded-2xl bg-purple-50 border border-purple-200\"><div class=\"text-[11px] text-stone-500\">Trang ph\u1EE5c D\xE2n t\u1ED9c<\/div><div class=\"text-sm font-extrabold text-purple-800\">").concat(esc(c.DanTocBocTham ? 'Dân tộc ' + c.DanTocBocTham.replace(/^Dân tộc\s+/i, '') : 'Chưa bốc thăm'), "<\/div><\/div>\n      <\/div>\n\n      <div class=\"grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs\">\n        <div class=\"p-4 rounded-2xl bg-blue-50/50 border border-blue-200 space-y-1.5 leading-relaxed\">\n          <div class=\"font-extrabold text-blue-900 text-sm\">Ban Ph\u1EE5 tr\xE1ch tr\u1EA1i<\/div>\n          <div><b>01 Th\u1EA7y/C\xF4:<\/b> ").concat(esc(c.ThayCoPhuTrach || '-'), "<\/div>\n          <div><b>01 SV Th\u1EF1c t\u1EADp:<\/b> ").concat(esc(c.SVThucTap || '-'), "<\/div>\n          <div><b>TV BTC (").concat(btcArr.length, "/3):<\/b> ").concat(esc(btcArr.join(' • ') || 'Chưa phân công'), "<\/div>\n        <\/div>\n        <div class=\"p-4 rounded-2xl bg-red-50/50 border border-red-200 space-y-1.5 leading-relaxed\">\n          <div class=\"font-extrabold text-red-900 text-sm\">Ban \u0110i\u1EC1u h\xE0nh tr\u1EA1i<\/div>\n          <div><b>01 Tr\u1EA1i tr\u01B0\u1EDFng:<\/b> <b class=\"text-red-800\">").concat(esc(c.TraiTruong || '-'), "<\/b><\/div>\n          <div><b>S\u0110T Tr\u1EA1i tr\u01B0\u1EDFng:<\/b> ").concat(ttPhone ? "<a href=\"tel:".concat(esc(ttPhone), "\" class=\"text-red-800 font-extrabold hover:underline\">").concat(esc(ttPhone), "<\/a>") : "<span class=\"text-stone-500 italic\">Ch\u01B0a c\u1EADp nh\u1EADt<\/span>", "<\/div>\n          <div><b>Tr\u1EA1i ph\xF3 (").concat(tpArr.length, "/3):<\/b> ").concat(esc(tpArr.join(' • ') || 'Chưa phân công'), "<\/div>\n          <div><b>01 Th\u1EE7 qu\u1EF9:<\/b> <b class=\"text-amber-900\">").concat(esc(c.ThuQuy || '-'), "<\/b><\/div>\n        <\/div>\n      <\/div>\n    <\/div>");
}
function renderCampsModule() {
  var camperOwnBox = document.getElementById('campsCamperOwnView');
  var topHdr = document.getElementById('campsTopHeaderCard');
  if (isCamperRoleUser()) {
    if (topHdr) topHdr.classList.add('hidden');
    document.getElementById('campsStaffView').classList.add('hidden');
    document.getElementById('campsMapView').classList.add('hidden');
    document.getElementById('campsTableView').classList.add('hidden');
    if (camperOwnBox) {
      camperOwnBox.classList.remove('hidden');
      var al = getAllowedCampsForUser();
      var myMa = al && al[0] ? al[0] : '';
      var myCamp = myMa ? DB.camps.find(function (x) {
        return x.MaTrai === myMa;
      }) : null;
      if (!myCamp) {
        camperOwnBox.innerHTML = "<div class=\"glass-card rounded-3xl p-6 text-center space-y-3\">\n          <div class=\"text-sm font-extrabold text-red-900\">B\u1EA1n ch\u01B0a \u0111\u0103ng k\xFD Ti\u1EC3u tr\u1EA1i<\/div>\n          <p class=\"text-xs text-stone-600\">H\xE3y v\xE0o m\u1EE5c <b>\u0110\u0103ng k\xFD tr\u1EA1i<\/b> ch\u1ECDn Ti\u1EC3u tr\u1EA1i c\u1EE7a m\xECnh \u0111\u1EC3 xem th\xF4ng tin Ph\xE2n c\xF4ng &amp; Ban \u0110i\u1EC1u h\xE0nh Ti\u1EC3u tr\u1EA1i t\u1EA1i \u0111\xE2y.<\/p>\n          <button type=\"button\" onclick=\"switchTab('portal')\" class=\"px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold\">Sang m\u1EE5c \u0110\u0103ng k\xFD tr\u1EA1i \u2192<\/button>\n        <\/div>";
      } else {
        var rk = computeAllRankings().find(function (r) {
          return r.MaTrai === myCamp.MaTrai;
        }) || {
          rank: '-',
          total: 0
        };
        var stMapCamper = getCampStatsMap();
        var memCnt = stMapCamper[myCamp.MaTrai] ? stMapCamper[myCamp.MaTrai].total : DB.regs.filter(function (r) {
          return r.MaTrai === myCamp.MaTrai;
        }).length;
        camperOwnBox.innerHTML = "\n          <div class=\"glass-card rounded-3xl overflow-hidden border border-stone-200 shadow-md max-w-4xl mx-auto\">\n            <div class=\"tet-gradient px-5 py-4 text-white flex items-center justify-between gap-2 flex-wrap\">\n              <h3 class=\"text-base sm:text-lg font-extrabold\">".concat(esc(myCamp.TenTrai), " (").concat(esc(myCamp.MaTrai), ")<\/h3>\n              ").concat(myCamp.LinkZalo ? "<a href=\"".concat(esc(myCamp.LinkZalo), "\" target=\"_blank\" rel=\"noopener noreferrer\" class=\"px-3 py-1 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold\">Nh\xF3m Zalo Tr\u1EA1i \u2197<\/a>") : '', "\n            <\/div>\n            <div class=\"p-5 bg-white\">\n              ").concat(buildCampAssignmentSummaryHtml(myCamp, rk, memCnt), "\n            <\/div>\n          <\/div>");
      }
    }
    return;
  }
  if (camperOwnBox) {
    camperOwnBox.classList.add('hidden');
    camperOwnBox.innerHTML = '';
  }
  if (topHdr) topHdr.classList.remove('hidden');
  setCampsViewMode(APP.campsViewMode || 'staff');
  var stats = getCampStatsMap();
  var ranks = computeAllRankings();
  var rankMap = {};
  ranks.forEach(function (r) {
    return rankMap[r.MaTrai] = r;
  });
  var perms = getUserPerms();
  var cntTeacher = 0,
    cntBtc = 0,
    cntExec = 0;
  DB.camps.forEach(function (c) {
    if (String(c.ThayCoPhuTrach || '').trim() && String(c.SVThucTap || '').trim()) cntTeacher++;
    if (formatCampBtcList(c).length >= 1) cntBtc++;
    if (String(c.TraiTruong || '').trim() && formatCampDeputiesList(c).length >= 1 && String(c.ThuQuy || '').trim()) cntExec++;
  });
  document.getElementById('statStaffTeacher').innerText = "".concat(cntTeacher, " / ").concat(DB.camps.length, " ti\u1EC3u tr\u1EA1i \u0111\u1EE7 GV & SVTT");
  document.getElementById('statStaffBTC').innerText = "".concat(cntBtc, " / ").concat(DB.camps.length, " ti\u1EC3u tr\u1EA1i \u0111\xE3 ph\xE2n c\xF4ng BTC");
  document.getElementById('statStaffExec').innerText = "".concat(cntExec, " / ").concat(DB.camps.length, " ti\u1EC3u tr\u1EA1i \u0111\u1EE7 TT, TP & Th\u1EE7 qu\u1EF9");
  var allowEditCampStaff = canEditCampStaffing();
  var hideStaffCards = shouldHideCampStaffSummaryCards();
  var summaryCardsEl = document.getElementById('campsStaffSummaryCards');
  if (summaryCardsEl) summaryCardsEl.classList.toggle('hidden', hideStaffCards);
  var btnExpAllTop = document.getElementById('btnExportAllCampsTop');
  if (btnExpAllTop) btnExpAllTop.classList.toggle('hidden', !canExportAll15CampsExcel());
  var btnExpStaff = document.getElementById('btnExportCampStaffing');
  if (btnExpStaff) btnExpStaff.classList.toggle('hidden', !!(APP.user && APP.user.role === 'thanh_vien_btc'));
  var tipBarEl = document.getElementById('campStaffMssvTipBar');
  if (tipBarEl) tipBarEl.classList.toggle('hidden', !allowEditCampStaff);
  var quickBtnEl = document.getElementById('btnQuickRoleMssv');
  if (quickBtnEl) quickBtnEl.classList.toggle('hidden', !allowEditCampStaff);
  var viewOnlyBadge = document.getElementById('badgeCampStaffViewOnly');
  if (viewOnlyBadge) viewOnlyBadge.classList.toggle('hidden', allowEditCampStaff);
  document.getElementById('btnSaveAllCampStaff').classList.toggle('hidden', !allowEditCampStaff);
  var dlDt = document.getElementById('dlDanTocVN');
  if (allowEditCampStaff && dlDt && !dlDt.innerHTML) {
    dlDt.innerHTML = DANH_SACH_DAN_TOC_VN.map(function (dt) {
      return "<option value=\"".concat(esc(dt), "\"><\/option>");
    }).join('');
  }
  if (allowEditCampStaff) refreshMasterMssvDatalist();
  var qStaff = String((document.getElementById('inpFilterCampStaff') || {}).value || '').trim().toLowerCase();
  var filteredCamps = DB.camps.filter(function (c) {
    if (!canUserViewCamp(c.MaTrai)) return false;
    if (!qStaff) return true;
    var hay = "".concat(c.MaTrai, " ").concat(c.TenTrai, " ").concat(c.DanTocBocTham || '', " ").concat(c.ThayCoPhuTrach, " ").concat(c.SVThucTap, " ").concat(c.BTCPhuTrach1, " ").concat(c.BTCPhuTrach2, " ").concat(c.BTCPhuTrach3 || '', " ").concat(c.TraiTruong, " ").concat(c.TraiPho1, " ").concat(c.TraiPho2, " ").concat(c.TraiPho3, " ").concat(c.ThuQuy).toLowerCase();
    return hay.includes(qStaff);
  });
  document.getElementById('tbodyCampStaffMatrix').innerHTML = filteredCamps.map(function (c) {
    var canEditAllSlots = allowEditCampStaff;
    var canEditExec = allowEditCampStaff;
    var cellInput = function cellInput(field, val, allowed, placeholder, useMssvLookup) {
      return allowed ? "<input type=\"text\" ".concat(useMssvLookup ? 'list="dlMasterMssvLookup" onchange="resolveMatrixStaffByMssv(this)"' : '', " data-stf-trai=\"").concat(c.MaTrai, "\" data-stf-k=\"").concat(field, "\" value=\"").concat(esc(val || ''), "\" title=\"").concat(esc(getPersonTooltipByRaw(val) || placeholder), "\" placeholder=\"").concat(placeholder, "\" class=\"w-36 border border-stone-300 rounded-lg px-2 py-1 text-xs focus:border-red-600 focus:outline-none\">") : "<span class=\"text-xs text-slate-700 whitespace-nowrap\" title=\"".concat(esc(getPersonTooltipByRaw(val)), "\">").concat(esc(val || '-'), "<\/span>");
    };
    return "<tr class=\"hover:bg-stone-50\">\n      <td class=\"py-2 px-2.5 bg-white sticky left-0 font-bold text-slate-900 whitespace-nowrap border-r border-stone-100\">\n        <span class=\"inline-block w-2.5 h-2.5 rounded-full mr-1\" style=\"background:".concat(esc(c.MaMauAo), "\"><\/span>").concat(esc(c.TenTrai), "\n      <\/td>\n      <td class=\"py-1.5 px-1.5 border-l border-stone-100 bg-purple-50/30\">").concat(canEditAllSlots ? "<input type=\"text\" list=\"dlDanTocVN\" data-stf-trai=\"".concat(c.MaTrai, "\" data-stf-k=\"DanTocBocTham\" value=\"").concat(esc(c.DanTocBocTham || ''), "\" placeholder=\"Ch\u1ECDn/nh\u1EADp d\xE2n t\u1ED9c...\" class=\"w-28 border border-purple-200 rounded-lg px-2 py-1 text-xs font-bold text-purple-900 focus:border-purple-600 focus:outline-none\">") : "<span class=\"text-xs font-bold text-purple-800 whitespace-nowrap\">".concat(esc(c.DanTocBocTham || 'Chưa bốc thăm'), "<\/span>"), "<\/td>\n      <td class=\"py-1.5 px-1.5 border-l border-stone-100\">").concat(cellInput('ThayCoPhuTrach', c.ThayCoPhuTrach, canEditAllSlots, '01 Thầy/Cô', false), "<\/td>\n      <td class=\"py-1.5 px-1.5\">").concat(cellInput('SVThucTap', c.SVThucTap, canEditAllSlots, 'Gõ MSSV hoặc tên SVTT', true), "<\/td>\n      <td class=\"py-1.5 px-1.5\">").concat(cellInput('BTCPhuTrach1', c.BTCPhuTrach1 || c.BTCPhuTrach, canEditAllSlots, 'Gõ MSSV / chọn BTC 1', true), "<\/td>\n      <td class=\"py-1.5 px-1.5\">").concat(cellInput('BTCPhuTrach2', c.BTCPhuTrach2, canEditAllSlots, 'Gõ MSSV / chọn BTC 2', true), "<\/td>\n      <td class=\"py-1.5 px-1.5\">").concat(cellInput('BTCPhuTrach3', c.BTCPhuTrach3, canEditAllSlots, 'Gõ MSSV / chọn BTC 3', true), "<\/td>\n      <td class=\"py-1.5 px-1.5 border-l border-stone-100\">").concat(cellInput('TraiTruong', c.TraiTruong, canEditExec, 'Gõ MSSV / Trại trưởng', true), "<\/td>\n      <td class=\"py-1.5 px-1.5\">").concat(canEditExec ? "<input type=\"tel\" data-stf-trai=\"".concat(c.MaTrai, "\" data-stf-k=\"SDTTraiTruong\" value=\"").concat(esc(getCampLeaderPhone(c)), "\" placeholder=\"Nh\u1EADp S\u0110T TT...\" class=\"w-28 border border-stone-300 rounded-lg px-2 py-1 text-xs font-semibold text-red-800 focus:border-red-600 focus:outline-none\">") : "<span class=\"text-xs font-semibold text-red-800 whitespace-nowrap\">".concat(esc(getCampLeaderPhone(c) || '-'), "<\/span>"), "<\/td>\n      <td class=\"py-1.5 px-1.5\">").concat(cellInput('TraiPho1', c.TraiPho1, canEditExec, 'Gõ MSSV / Trại phó 1', true), "<\/td>\n      <td class=\"py-1.5 px-1.5\">").concat(cellInput('TraiPho2', c.TraiPho2, canEditExec, 'Gõ MSSV / Trại phó 2', true), "<\/td>\n      <td class=\"py-1.5 px-1.5\">").concat(cellInput('TraiPho3', c.TraiPho3, canEditExec, 'Gõ MSSV / Trại phó 3', true), "<\/td>\n      <td class=\"py-1.5 px-1.5 bg-amber-50/30\">").concat(cellInput('ThuQuy', c.ThuQuy, canEditExec, 'Gõ MSSV / Thủ quỹ', true), "<\/td>\n      <td class=\"py-1.5 px-2 text-center border-l border-stone-100 whitespace-nowrap space-x-1\">\n        ").concat(canEditExec ? "<button type=\"button\" onclick=\"openEditCampModal('".concat(c.MaTrai, "')\" class=\"px-2.5 py-1 rounded-lg bg-red-50 text-red-700 font-bold hover:bg-red-100\">Ch\u1ECDn t\u1EEB DS / MSSV<\/button>") : "<button type=\"button\" onclick=\"inspectCampDetail('".concat(c.MaTrai, "')\" class=\"text-blue-700 font-bold hover:underline\">Xem<\/button>"), "\n      <\/td>\n    <\/tr>");
  }).join('') || "<tr><td colspan=\"14\" class=\"py-6 text-center text-stone-400\">Kh\xF4ng t\xECm th\u1EA5y ti\u1EC3u tr\u1EA1i ph\xF9 h\u1EE3p.<\/td><\/tr>";
  var renderBooth = function renderBooth(c) {
    var allowedToView = canUserViewCamp(c.MaTrai);
    if (!allowedToView) {
      return "<div class=\"rounded-2xl p-3.5 bg-stone-100/80 border border-stone-200 opacity-55 flex flex-col justify-between space-y-2 select-none\" style=\"border-top: 4px solid #cbd5e1\">\n        <div class=\"flex items-center justify-between gap-1\">\n          <span class=\"text-[11px] font-bold px-2 py-0.5 rounded bg-stone-400 text-white\">".concat(esc(c.MaTrai), "<\/span>\n          <span class=\"text-[10px] font-semibold text-stone-500\">Ngo\xE0i ph\u1EA1m vi ph\u1EE5 tr\xE1ch<\/span>\n        <\/div>\n        <div class=\"text-xs font-bold text-stone-500 mt-1 line-clamp-1\">").concat(esc(c.TenTrai), "<\/div>\n        <div class=\"text-[10px] text-stone-400\">Ch\u1EC9 BTC / Tr\u1EA1i tr\u01B0\u1EDFng / Tr\u1EA1i ph\xF3 c\u1EE7a ").concat(esc(c.MaTrai), " v\xE0 Admin \u0111\u01B0\u1EE3c xem chi ti\u1EBFt.<\/div>\n      <\/div>");
    }
    var st = stats[c.MaTrai];
    var rk = rankMap[c.MaTrai] || {
      rank: '-',
      total: 0
    };
    var pct = Math.min(100, Math.round(st.total / Math.max(1, c.MaxNam + c.MaxNu) * 100));
    var canEdit = allowEditCampStaff;
    return "<div onclick=\"inspectCampDetail('".concat(c.MaTrai, "')\" class=\"camp-booth cursor-pointer rounded-2xl p-3.5 bg-white border border-stone-200 flex flex-col justify-between space-y-2.5\" style=\"border-top: 4px solid ").concat(esc(c.MaMauAo), "\">\n      <div>\n        <div class=\"flex items-center justify-between gap-1\">\n          <span class=\"text-[11px] font-black px-2 py-0.5 rounded text-white\" style=\"background:").concat(esc(c.MaMauAo), "\">").concat(esc(c.MaTrai), "<\/span>\n          <span class=\"text-[11px] font-extrabold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200\">H\u1EA1ng #").concat(rk.rank, " (").concat(rk.total, "\u0111)<\/span>\n        <\/div>\n        <div class=\"text-xs font-extrabold text-slate-900 mt-1.5 line-clamp-1\">").concat(esc(c.TenTrai), "<\/div>\n        <div class=\"text-[11px] text-stone-500 truncate\">TT: <b class=\"text-slate-700\">").concat(esc(c.TraiTruong), "<\/b> \u2022 TQ: <b class=\"text-slate-700\">").concat(esc(c.ThuQuy || '-'), "<\/b><\/div>\n        <div class=\"text-[11px] text-stone-500 truncate\">GV: ").concat(esc(c.ThayCoPhuTrach), "<\/div>\n        <div class=\"text-[11px] text-purple-800 font-bold truncate\">\uD83C\uDFAD Trang ph\u1EE5c DT: ").concat(esc(c.DanTocBocTham || 'Chưa bốc thăm'), "<\/div>\n      <\/div>\n      <div>\n        <div class=\"flex justify-between text-[10px] font-semibold text-stone-600 mb-1\">\n          <span>Tr\u1EA1i sinh Nam ").concat(st.nam, "/").concat(c.MaxNam, " \u2022 N\u1EEF ").concat(st.nu, "/").concat(c.MaxNu, "<\/span>\n          <span>").concat(st.total, "/").concat(c.MaxNam + c.MaxNu, "<\/span>\n        <\/div>\n        <div class=\"h-1.5 rounded-full bg-stone-100 overflow-hidden\"><div class=\"h-full\" style=\"width:").concat(pct, "%; background:").concat(esc(c.MaMauAo), "\"><\/div><\/div>\n        <div class=\"flex items-center justify-between mt-2 pt-1.5 border-t border-stone-100 text-[11px]\">\n          <span class=\"text-stone-500\">\xC1o ").concat(esc(c.MauAo), "<\/span>\n          ").concat(canEdit ? "<button type=\"button\" onclick=\"event.stopPropagation(); openEditCampModal('".concat(c.MaTrai, "')\" class=\"text-red-700 font-bold hover:underline\">Ph\xE2n c\xF4ng<\/button>") : "<span class=\"text-blue-700 font-semibold\">H\u1ED3 s\u01A1 \u2192<\/span>", "\n        <\/div>\n      <\/div>\n    <\/div>");
  };
  if (canAccessCampsCourtyardMap()) {
    document.getElementById('courtyardLeft').innerHTML = DB.camps.slice(0, 7).map(renderBooth).join('');
    document.getElementById('courtyardRight').innerHTML = DB.camps.slice(7, 14).map(renderBooth).join('');
    var alumMount = document.getElementById('courtyardCenterAlumni');
    if (alumMount) alumMount.innerHTML = DB.camps.slice(14).map(renderBooth).join('');
  } else {
    document.getElementById('courtyardLeft').innerHTML = '';
    document.getElementById('courtyardRight').innerHTML = '';
    var alumMount2 = document.getElementById('courtyardCenterAlumni');
    if (alumMount2) alumMount2.innerHTML = '';
  }
  document.getElementById('tbodyCampsList').innerHTML = getVisibleCampsList().map(function (c) {
    var st = stats[c.MaTrai];
    var btcArr = formatCampBtcList(c);
    var tpArr = formatCampDeputiesList(c);
    var canEdit = allowEditCampStaff;
    return "<tr class=\"hover:bg-stone-50\">\n      <td class=\"py-2.5 px-2.5 text-center font-extrabold text-red-700\">".concat(esc(c.MaTrai), "<\/td>\n      <td class=\"py-2.5 px-2.5\">\n        <button type=\"button\" onclick=\"inspectCampDetail('").concat(c.MaTrai, "')\" class=\"font-bold text-slate-900 hover:text-red-700 text-left\">").concat(esc(c.TenTrai), "<\/button>\n        <div class=\"text-[11px] text-stone-500\">").concat(esc(c.GhiChu), "<\/div>\n      <\/td>\n      <td class=\"py-2.5 px-2.5 text-center\">\n        <span class=\"inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ").concat(c.DanTocBocTham ? 'bg-purple-50 text-purple-800 border border-purple-200' : 'bg-stone-100 text-stone-400', "\">").concat(esc(c.DanTocBocTham || 'Chưa bốc thăm'), "<\/span>\n      <\/td>\n      <td class=\"py-2.5 px-2.5 text-[11px] leading-relaxed\">\n        <div><b>Th\u1EA7y/C\xF4:<\/b> ").concat(esc(c.ThayCoPhuTrach || '-'), "<\/div>\n        <div><b>SVTT:<\/b> ").concat(esc(c.SVThucTap || '-'), "<\/div>\n        <div><b>BTC (").concat(btcArr.length, "/3):<\/b> ").concat(esc(btcArr.join(', ') || '-'), "<\/div>\n      <\/td>\n      <td class=\"py-2.5 px-2.5 text-[11px] leading-relaxed\">\n        <div><b>Tr\u1EA1i tr\u01B0\u1EDFng:<\/b> <span class=\"text-red-800 font-bold\">").concat(esc(c.TraiTruong || '-'), "<\/span><\/div>\n        <div><b>S\u0110T Tr\u1EA1i tr\u01B0\u1EDFng:<\/b> <span class=\"text-red-800 font-bold\">").concat(esc(getCampLeaderPhone(c) || 'Chưa cập nhật'), "<\/span><\/div>\n        <div><b>Tr\u1EA1i ph\xF3 (").concat(tpArr.length, "/3):<\/b> ").concat(esc(tpArr.join(', ') || '-'), "<\/div>\n        <div><b>Th\u1EE7 qu\u1EF9:<\/b> <span class=\"text-amber-900 font-semibold\">").concat(esc(c.ThuQuy || '-'), "<\/span><\/div>\n      <\/td>\n      <td class=\"py-2.5 px-2.5 text-center\">\n        <span class=\"inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold\">\n          <span class=\"w-2.5 h-2.5 rounded-full\" style=\"background:").concat(esc(c.MaMauAo), "\"><\/span>").concat(esc(c.MauAo), "\n        <\/span>\n      <\/td>\n      <td class=\"py-2.5 px-2.5 text-center font-bold text-blue-700\">").concat(st.nam, "/").concat(c.MaxNam, "<\/td>\n      <td class=\"py-2.5 px-2.5 text-center font-bold text-pink-700\">").concat(st.nu, "/").concat(c.MaxNu, "<\/td>\n      <td class=\"py-2.5 px-2.5 text-center\">\n        ").concat(c.LinkZalo ? "<a href=\"".concat(esc(c.LinkZalo), "\" target=\"_blank\" rel=\"noopener noreferrer\" class=\"px-2 py-0.5 rounded bg-blue-600 text-white text-[11px] font-bold\">Zalo<\/a>") : '-', "\n      <\/td>\n      <td class=\"py-2.5 px-2.5 text-center space-x-1 whitespace-nowrap\">\n        ").concat(canEdit ? "<button type=\"button\" onclick=\"openEditCampModal('".concat(c.MaTrai, "')\" class=\"px-2 py-1 rounded-lg bg-red-50 text-red-700 font-bold hover:bg-red-100\">Ph\xE2n c\xF4ng<\/button>") : '', "\n        ").concat(perms.manage_students ? "<button type=\"button\" onclick=\"openAdminRegisterCamperModal('', '".concat(c.MaTrai, "')\" class=\"px-2 py-1 rounded-lg bg-blue-50 text-blue-700 font-bold hover:bg-blue-100\">+ \u0110K SV<\/button>") : '', "\n        <button type=\"button\" onclick=\"exportSingleCampExcel('").concat(c.MaTrai, "')\" class=\"px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold hover:bg-emerald-100\">Excel<\/button>\n      <\/td>\n    <\/tr>");
  }).join('');
}
function normMssvClient(val) {
  return String(val || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}
function findStudentInMasterByMssvOrRaw(rawInput) {
  var s = String(rawInput || '').trim();
  if (!s) return null;
  var candidateMssv = s;
  var parenMatch = s.match(/\(([0-9A-Za-z.\-_]{5,20})\)/);
  if (parenMatch) {
    candidateMssv = parenMatch[1];
  } else if (s.includes('|')) {
    candidateMssv = s.split('|')[0].trim();
  } else if (s.includes(' - ')) {
    var left = s.split(' - ')[0].trim();
    if (/\d{4,}/.test(left)) candidateMssv = left;
  }
  var mk = normMssvClient(candidateMssv);
  var fullMk = normMssvClient(s);
  var lower = s.toLowerCase();
  if (mk && mk.length >= 5) {
    var byM = DB.students.find(function (x) {
      return normMssvClient(x.MSSV) === mk;
    });
    if (byM) return byM;
    var byReg = DB.regs.find(function (x) {
      return normMssvClient(x.MSSV) === mk;
    });
    if (byReg) return byReg;
  }
  if (fullMk && fullMk.length >= 5) {
    var byFull = DB.students.find(function (x) {
      return normMssvClient(x.MSSV) === fullMk;
    });
    if (byFull) return byFull;
  }
  if (lower.includes('@')) {
    var byEm = DB.students.find(function (x) {
      return String(x.Email || '').toLowerCase() === lower;
    });
    if (byEm) return byEm;
  }
  return null;
}
function formatStudentDisplayWithMssv(sv) {
  if (!sv) return '';
  return sv.MSSV ? "".concat(sv.HoTen, " (").concat(sv.MSSV, ")") : sv.HoTen;
}
function getPersonTooltipByRaw(rawVal) {
  var sv = findStudentInMasterByMssvOrRaw(rawVal);
  if (!sv) return '';
  var parts = ["H\u1ECD t\xEAn: ".concat(sv.HoTen), "MSSV: ".concat(sv.MSSV), "GT: ".concat(sv.GioiTinh)];
  if (sv.PhongO) parts.push("Ph\xF2ng: ".concat(sv.PhongO));
  if (sv.NganhHoc) parts.push("Ng\xE0nh: ".concat(sv.NganhHoc));
  if (sv.SDT) parts.push("S\u0110T: ".concat(sv.SDT));
  return parts.join(' • ');
}
function refreshMasterMssvDatalist() {
  var dl = document.getElementById('dlMasterMssvLookup');
  if (!dl || !DB || !Array.isArray(DB.students)) return;
  var regMap = {};
  (DB.regs || []).forEach(function (r) {
    regMap[normMssvClient(r.MSSV) || r.Email.toLowerCase()] = r.MaTrai;
  });
  var svOpts = DB.students.map(function (s) {
    var campTag = regMap[normMssvClient(s.MSSV) || s.Email.toLowerCase()];
    var label = "".concat(s.HoTen, " \u2022 ").concat(campTag ? 'Trại sinh ' + campTag : 'SV KTX', " \u2022 ").concat(s.PhongO || '', " ").concat(s.SDT ? '• ' + s.SDT : '');
    return "<option value=\"".concat(esc(s.HoTen), " (").concat(esc(s.MSSV), ")\" label=\"").concat(esc(s.MSSV + ' — ' + label), "\"><\/option>");
  });
  var btcOpts = (DB.users || []).filter(function (u) {
    return u.Role !== 'admin' && u.Role !== 'trai_sinh';
  }).map(function (u) {
    return "<option value=\"".concat(esc(u.FullName), "\" label=\"T\xE0i kho\u1EA3n \u0110H: ").concat(esc(u.Username), " (").concat(esc(u.MaTrai), ")\"><\/option>");
  });
  dl.innerHTML = svOpts.concat(btcOpts).join('');
}
function resolveMatrixStaffByMssv(inputEl) {
  if (!inputEl) return;
  var raw = String(inputEl.value || '').trim();
  if (!raw) return;
  var sv = findStudentInMasterByMssvOrRaw(raw);
  if (sv) {
    var formatted = formatStudentDisplayWithMssv(sv);
    inputEl.value = formatted;
    inputEl.title = getPersonTooltipByRaw(formatted);
    var ma = inputEl.dataset.stfTrai;
    var key = inputEl.dataset.stfK;
    var camp = DB.camps.find(function (c) {
      return c.MaTrai === ma;
    });
    if (camp && key) {
      camp[key] = formatted;
      if (key === 'TraiTruong' && sv.SDT) {
        camp.SDTTraiTruong = String(sv.SDT).trim();
        var phInp = document.querySelector("#tbodyCampStaffMatrix input[data-stf-trai=\"".concat(ma, "\"][data-stf-k=\"SDTTraiTruong\"]"));
        if (phInp) phInp.value = camp.SDTTraiTruong;
      }
    }
    showToast("\u0110\xE3 l\u1EA5y th\xF4ng tin t\u1EEB DataSinhVien: ".concat(sv.HoTen, " (").concat(sv.MSSV, ") \u2022 ").concat(sv.PhongO || 'KTX').concat(sv.SDT ? ' • SĐT: ' + sv.SDT : ''), 'info');
  }
}
function ensureStaffRegisteredInCampIfChecked(campCode, rawPersonStr) {
  var sv = findStudentInMasterByMssvOrRaw(rawPersonStr);
  if (!sv || !sv.Email) return false;
  var existingReg = DB.regs.find(function (r) {
    return sv.MSSV && normMssvClient(r.MSSV) === normMssvClient(sv.MSSV) || String(r.Email || '').toLowerCase() === String(sv.Email || '').toLowerCase();
  });
  if (existingReg) return false;
  DB.regs.push({
    Email: sv.Email,
    MSSV: sv.MSSV,
    HoTen: sv.HoTen,
    GioiTinh: sv.GioiTinh || 'Nam',
    PhongO: sv.PhongO || '',
    NganhHoc: sv.NganhHoc || '',
    MaTrai: campCode,
    ThoiGianDK: nowVNStr(),
    TrangThaiMail: 'Chưa gửi',
    ThoiGianGuiMail: '',
    SizeAo: getShirtSizes()[2] || 'L',
    SoLanDoiTrai: 0,
    SoLanDoiSize: 0,
    SDT: sv.SDT || ''
  });
  return true;
}
function saveAllCampStaffingBatch() {
  if (!canEditCampStaffing()) {
    showToast('Phần Tiểu trại ở chế độ chỉ xem, chỉ Admin mới có quyền cập nhật và lưu phân công!', 'error');
    return;
  }
  var inputs = document.querySelectorAll('#tbodyCampStaffMatrix input[data-stf-trai]');
  if (!inputs.length) return;
  inputs.forEach(function (inp) {
    var raw = inp.value.trim();
    var ma = inp.dataset.stfTrai;
    var key = inp.dataset.stfK;
    var camp = DB.camps.find(function (c) {
      return c.MaTrai === ma;
    });
    if (key === 'SDTTraiTruong' || key === 'DanTocBocTham') {
      if (camp) camp[key] = raw;
      return;
    }
    var sv = findStudentInMasterByMssvOrRaw(raw);
    var finalVal = sv ? formatStudentDisplayWithMssv(sv) : raw;
    inp.value = finalVal;
    if (camp) {
      camp[key] = finalVal;
      if (key === 'TraiTruong' && sv && sv.SDT && !camp.SDTTraiTruong) {
        camp.SDTTraiTruong = String(sv.SDT).trim();
      }
    }
  });
  persistDb({
    saveCamps: true
  });
  renderCurrentAndGlobal();
  showToast('Đã lưu bảng phân công nhân sự (chuẩn hóa thông tin từ MSSV DataSinhVien) cho 15 tiểu trại!');
}
function exportCampStaffingExcel() {
  if (APP.user && APP.user.role === 'thanh_vien_btc') {
    showToast('Thành viên BTC không có quyền xuất bảng nhân sự toàn hội trại!', 'error');
    return;
  }
  var stats = getCampStatsMap();
  var rows = getVisibleCampsList().map(function (c, i) {
    return {
      'STT': i + 1,
      'Mã Trại': c.MaTrai,
      'Tên Tiểu trại': c.TenTrai,
      'Trang phục Dân tộc (Bốc thăm)': c.DanTocBocTham || '',
      '1. Thầy/Cô phụ trách (01)': c.ThayCoPhuTrach || '',
      '2. SV Thực tập phụ trách (01)': c.SVThucTap || '',
      '3. TV BTC phụ trách 1': c.BTCPhuTrach1 || c.BTCPhuTrach || '',
      '4. TV BTC phụ trách 2': c.BTCPhuTrach2 || '',
      '5. TV BTC phụ trách 3 (Tối đa 3)': c.BTCPhuTrach3 || '',
      '5. Trại trưởng (01)': c.TraiTruong || '',
      'SĐT Trại trưởng': getCampLeaderPhone(c) || '',
      '6. Trại phó 1': c.TraiPho1 || '',
      '7. Trại phó 2': c.TraiPho2 || '',
      '8. Trại phó 3 (Tối đa 3)': c.TraiPho3 || '',
      '9. Thủ quỹ (01)': c.ThuQuy || '',
      'Trại sinh Nam': "".concat(stats[c.MaTrai].nam, "/").concat(c.MaxNam),
      'Trại sinh Nữ': "".concat(stats[c.MaTrai].nu, "/").concat(c.MaxNu),
      'Màu áo': c.MauAo || '',
      'Link Zalo': c.LinkZalo || ''
    };
  });
  downloadExcelWorkbook([{
    name: 'PhanCong_NhanSu_15Trai',
    rows: rows
  }], 'PhanCong_NhanSu_15TieuTrai_TraiXuan2027.xlsx');
}
function inspectCampDetail(maTrai) {
  var canViewAnyForOverview = canViewAllCampersInStudentsTab();
  if (!canViewAnyForOverview && !canUserViewCamp(maTrai)) {
    showToast('Bạn chỉ được phép xem thông tin Tiểu trại của mình!', 'error');
    return;
  }
  var c = DB.camps.find(function (x) {
    return x.MaTrai === maTrai;
  });
  if (!c) return;
  var members = DB.regs.filter(function (r) {
    return r.MaTrai === maTrai;
  });
  var campSt = getCampStatsMap()[maTrai];
  var totalMemberCount = campSt ? campSt.total : members.length;
  var rk = computeAllRankings().find(function (r) {
    return r.MaTrai === maTrai;
  }) || {
    rank: '-',
    total: 0
  };
  if (isCamperRoleUser()) {
    openModal("".concat(c.TenTrai, " (").concat(c.MaTrai, ")"), buildCampAssignmentSummaryHtml(c, rk, totalMemberCount), "<button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 text-xs font-bold\">\u0110\xF3ng<\/button>", 'max-w-2xl');
    return;
  }
  var perms = getUserPerms();
  var canEdit = canEditCampStaffing();
  var memHtml = members.length ? "<div class=\"max-h-44 overflow-y-auto border border-stone-200 rounded-xl divide-y divide-stone-100\">\n        ".concat(members.map(function (m, i) {
    return "<div class=\"px-3 py-1.5 flex items-center justify-between text-xs\">\n          <span><b>".concat(i + 1, ". ").concat(esc(m.HoTen), "<\/b> (").concat(esc(m.MSSV), ") \u2022 ").concat(esc(m.PhongO)).concat(m.SDT ? ' • ' + esc(m.SDT) : '', "<\/span>\n          <span class=\"font-bold ").concat(m.SizeAo ? 'text-red-700' : 'text-amber-700', "\">").concat(m.SizeAo ? 'Size ' + esc(m.SizeAo) : 'Chưa ĐK size', "<\/span>\n        <\/div>");
  }).join(''), "\n      <\/div>") : "<div class=\"p-3 rounded-xl bg-stone-50 text-stone-500 text-center text-xs\">Ch\u01B0a c\xF3 tr\u1EA1i sinh \u0111\u0103ng k\xFD v\xE0o ti\u1EC3u tr\u1EA1i n\xE0y.<\/div>";
  openModal("".concat(c.TenTrai, " (").concat(c.MaTrai, ")"), "<div class=\"space-y-3\">\n      ".concat(buildCampAssignmentSummaryHtml(c, rk, members.length), "\n      <div>\n        <div class=\"flex items-center justify-between mb-1.5\">\n          <span class=\"text-xs font-extrabold text-slate-800\">Danh s\xE1ch Tr\u1EA1i sinh \u0111\xE3 \u0111\u0103ng k\xFD (").concat(members.length, ")<\/span>\n          ").concat(perms.manage_students ? "<button type=\"button\" onclick=\"openAdminRegisterCamperModal('', '".concat(c.MaTrai, "')\" class=\"px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-bold\">+ \u0110\u0103ng k\xFD Tr\u1EA1i sinh theo MSSV<\/button>") : '', "\n        <\/div>\n        ").concat(memHtml, "\n      <\/div>\n    <\/div>"), "<button type=\"button\" onclick=\"exportSingleCampExcel('".concat(c.MaTrai, "')\" class=\"px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold\">Xu\u1EA5t Excel ").concat(c.MaTrai, "<\/button>\n     ").concat(canEdit ? "<button type=\"button\" onclick=\"openEditCampModal('".concat(c.MaTrai, "')\" class=\"px-3 py-2 rounded-xl bg-red-700 text-white text-xs font-bold\">Ph\xE2n c\xF4ng TT / TP / BTC<\/button>") : '', "\n     <button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-bold\">\u0110\xF3ng<\/button>"), 'max-w-2xl');
}
var MODAL_PICKER_STATE = {
  targetInputId: '',
  maTrai: '',
  roleLabel: '',
  sourceTab: 'camp'
};
function renderModalFieldHint(inputId) {
  var inp = document.getElementById(inputId);
  var hint = document.getElementById('hint_' + inputId);
  if (!inp || !hint) return;
  var sv = findStudentInMasterByMssvOrRaw(inp.value);
  if (sv) {
    hint.innerHTML = "<span class=\"text-emerald-700 font-semibold\">\u2713 \u0110\xE3 kh\u1EDBp DataSinhVien: <b>".concat(esc(sv.HoTen), "<\/b> (").concat(esc(sv.MSSV), ") \u2022 ").concat(esc(sv.PhongO || 'KTX')).concat(sv.SDT ? ' • SĐT: ' + esc(sv.SDT) : '', "<\/span>");
  } else {
    hint.innerHTML = "<span class=\"text-stone-400\">G\xF5 MSSV (VD: 4901104001) \u0111\u1EC3 t\u1EF1 l\u1EA5y t\u1EEB DataSinhVien ho\u1EB7c b\u1EA5m \"Ch\u1ECDn t\u1EEB DS\"<\/span>";
  }
}
function resolveModalStaffInput(inputId) {
  var inp = document.getElementById(inputId);
  if (!inp) return;
  var sv = findStudentInMasterByMssvOrRaw(inp.value);
  if (sv) {
    inp.value = formatStudentDisplayWithMssv(sv);
    if (inputId === 'edCampTT' && sv.SDT) {
      var sdtEl = document.getElementById('edCampTTSdt');
      if (sdtEl) sdtEl.value = sv.SDT;
    }
  }
  renderModalFieldHint(inputId);
}
function openInlineStaffPicker(inputId, maTrai, roleLabel, defaultSource) {
  MODAL_PICKER_STATE = {
    targetInputId: inputId,
    maTrai: maTrai,
    roleLabel: roleLabel,
    sourceTab: defaultSource || 'camp'
  };
  var box = document.getElementById('inlineStaffPickerDrawer');
  if (!box) return;
  box.classList.remove('hidden');
  document.getElementById('lblInlinePickerRole').innerText = "".concat(roleLabel, " (").concat(maTrai, ")");
  var qInp = document.getElementById('inpInlinePickerSearch');
  if (qInp) {
    qInp.value = '';
    qInp.focus();
  }
  renderInlineStaffPickerList();
}
function setInlinePickerSource(tab) {
  MODAL_PICKER_STATE.sourceTab = tab;
  renderInlineStaffPickerList();
}
function renderInlineStaffPickerList() {
  var st = MODAL_PICKER_STATE;
  var q = String((document.getElementById('inpInlinePickerSearch') || {}).value || '').trim().toLowerCase();
  var qMssv = normMssvClient(q);
  ['camp', 'master', 'btc'].forEach(function (t) {
    var b = document.getElementById('btnPickSrc_' + t);
    if (b) {
      b.className = 'px-2.5 py-1 rounded-lg text-[11px] font-bold transition ' + (st.sourceTab === t ? 'bg-red-700 text-white' : 'bg-white border border-stone-300 text-stone-600 hover:bg-stone-100');
    }
  });
  var regCampMap = {};
  DB.regs.forEach(function (r) {
    regCampMap[normMssvClient(r.MSSV) || r.Email.toLowerCase()] = r.MaTrai;
  });
  var items = [];
  if (st.sourceTab === 'camp') {
    var campRegs = DB.regs.filter(function (r) {
      return r.MaTrai === st.maTrai;
    });
    items = campRegs.map(function (r) {
      var sv = findStudentInMasterByMssvOrRaw(r.MSSV) || r;
      return {
        value: formatStudentDisplayWithMssv(sv),
        title: "".concat(sv.HoTen, " (").concat(sv.MSSV, ")"),
        sub: "Tr\u1EA1i sinh ".concat(st.maTrai, " \u2022 ").concat(sv.GioiTinh, " \u2022 ").concat(sv.PhongO || '', " \u2022 ").concat(sv.NganhHoc || '').concat(sv.SDT ? ' • SĐT: ' + sv.SDT : ''),
        search: "".concat(sv.MSSV, " ").concat(normMssvClient(sv.MSSV), " ").concat(sv.HoTen, " ").concat(sv.PhongO, " ").concat(sv.NganhHoc, " ").concat(sv.SDT || '').toLowerCase()
      };
    });
  } else if (st.sourceTab === 'master') {
    items = DB.students.map(function (sv) {
      var curCamp = regCampMap[normMssvClient(sv.MSSV) || sv.Email.toLowerCase()];
      return {
        value: formatStudentDisplayWithMssv(sv),
        title: "".concat(sv.HoTen, " (").concat(sv.MSSV, ")"),
        sub: "".concat(curCamp ? 'Đã ĐK ' + curCamp : 'Chưa ĐK trại', " \u2022 ").concat(sv.GioiTinh, " \u2022 ").concat(sv.PhongO || '', " \u2022 ").concat(sv.NganhHoc || '').concat(sv.SDT ? ' • SĐT: ' + sv.SDT : ''),
        search: "".concat(sv.MSSV, " ").concat(normMssvClient(sv.MSSV), " ").concat(sv.HoTen, " ").concat(sv.PhongO, " ").concat(sv.NganhHoc, " ").concat(sv.Lop || '', " ").concat(sv.Khoa || '', " ").concat(sv.SDT || '').toLowerCase()
      };
    });
  } else {
    var userItems = (DB.users || []).filter(function (u) {
      return u.Role !== 'trai_sinh';
    }).map(function (u) {
      var sv = findStudentInMasterByMssvOrRaw(u.FullName);
      var val = sv ? formatStudentDisplayWithMssv(sv) : u.FullName;
      return {
        value: val,
        title: val,
        sub: "T\xE0i kho\u1EA3n: ".concat(u.Username, " \u2022 Vai tr\xF2: ").concat(getRoleTitle(u.Role), " \u2022 Ph\u1EA1m vi: ").concat(u.MaTrai),
        search: "".concat(u.Username, " ").concat(u.FullName, " ").concat(u.MaTrai).toLowerCase()
      };
    });
    var svAll = DB.students.map(function (sv) {
      return {
        value: formatStudentDisplayWithMssv(sv),
        title: "".concat(sv.HoTen, " (").concat(sv.MSSV, ")"),
        sub: "SV DataSinhVien \u2022 ".concat(sv.PhongO || '', " \u2022 ").concat(sv.NganhHoc || '').concat(sv.SDT ? ' • SĐT: ' + sv.SDT : ''),
        search: "".concat(sv.MSSV, " ").concat(normMssvClient(sv.MSSV), " ").concat(sv.HoTen, " ").concat(sv.PhongO, " ").concat(sv.NganhHoc).toLowerCase()
      };
    });
    items = userItems.concat(svAll);
  }
  var filtered = items.filter(function (it) {
    return !q || it.search.includes(q) || qMssv && it.search.includes(qMssv.toLowerCase());
  }).slice(0, 30);
  var listEl = document.getElementById('inlineStaffPickerRows');
  if (!listEl) return;
  if (!filtered.length) {
    listEl.innerHTML = "<div class=\"p-3 text-center text-stone-500 text-xs\">".concat(st.sourceTab === 'camp' ? 'Tiểu trại này chưa có Trại sinh phù hợp — hãy bấm tab "Toàn bộ DataSinhVien" để chọn từ danh sách Sinh viên KTX!' : 'Không tìm thấy nhân sự khớp từ khóa.', "<\/div>");
    return;
  }
  listEl.innerHTML = filtered.map(function (it) {
    return "\n    <button type=\"button\" onclick=\"pickInlineStaffValue('".concat(esc(it.value), "')\" class=\"w-full text-left px-3 py-2 hover:bg-red-50 flex items-center justify-between gap-2 transition\">\n      <div>\n        <div class=\"font-bold text-slate-900 text-xs\">").concat(esc(it.title), "<\/div>\n        <div class=\"text-[11px] text-stone-500\">").concat(esc(it.sub), "<\/div>\n      <\/div>\n      <span class=\"px-2 py-0.5 rounded-lg bg-red-700 text-white text-[10px] font-extrabold shrink-0\">Ch\u1ECDn<\/span>\n    <\/button>\n  ");
  }).join('');
}
function pickInlineStaffValue(val) {
  var inp = document.getElementById(MODAL_PICKER_STATE.targetInputId);
  if (inp) {
    inp.value = val;
    if (MODAL_PICKER_STATE.targetInputId === 'edCampTT') {
      var sv = findStudentInMasterByMssvOrRaw(val);
      var sdtEl = document.getElementById('edCampTTSdt');
      if (sv && sv.SDT && sdtEl) sdtEl.value = sv.SDT;
    }
    renderModalFieldHint(MODAL_PICKER_STATE.targetInputId);
  }
  var box = document.getElementById('inlineStaffPickerDrawer');
  if (box) box.classList.add('hidden');
}
function openCampEthnicDrawModal() {
  if (!isAdminUser()) {
    showToast('Chỉ Admin mới thực hiện bốc thăm / phân bổ Trang phục Dân tộc toàn hội trại!', 'error');
    return;
  }
  var dlOpts = DANH_SACH_DAN_TOC_VN.map(function (dt) {
    return "<option value=\"".concat(esc(dt), "\"><\/option>");
  }).join('');
  openModal('Bốc thăm Trang phục Dân tộc cho 15 Tiểu trại', "<div class=\"space-y-3 text-xs\">\n      <div class=\"p-3 rounded-2xl bg-purple-50 border border-purple-200 flex items-center justify-between gap-2 flex-wrap\">\n        <div class=\"text-purple-950 leading-relaxed\">\n          <b>Th\u1EC3 l\u1EC7 Ph\u1EA7n thi Trang ph\u1EE5c D\xE2n t\u1ED9c &amp; Phi\xEAn ch\u1EE3 qu\xEA:<\/b> M\u1ED7i ti\u1EC3u tr\u1EA1i b\u1ED1c th\u0103m 01 d\xE2n t\u1ED9c Vi\u1EC7t Nam \u0111\u1EC3 tr\xECnh di\u1EC5n trang ph\u1EE5c truy\u1EC1n th\u1ED1ng (t\u1ED1i thi\u1EC3u 4 b\u1ED9 nam/n\u1EEF) v\xE0 chu\u1EA9n b\u1ECB 01 m\xF3n \u0111\u1EB7c s\u1EA3n t\u01B0\u01A1ng \u1EE9ng.\n        <\/div>\n        <div class=\"flex items-center gap-1.5 flex-wrap\">\n          <button type=\"button\" onclick=\"randomDrawEthnicCostumesForCamps(false)\" class=\"px-3 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-extrabold shadow-xs\">\uD83C\uDFB2 B\u1ED1c ng\u1EABu nhi\xEAn c\xE1c tr\u1EA1i ch\u01B0a c\xF3<\/button>\n          <button type=\"button\" onclick=\"randomDrawEthnicCostumesForCamps(true)\" class=\"px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-red-950 font-extrabold\">\uD83D\uDD04 Quay m\u1EDBi c\u1EA3 15 tr\u1EA1i<\/button>\n        <\/div>\n      <\/div>\n      <datalist id=\"dlModalDanTocVN\">".concat(dlOpts, "<\/datalist>\n      <div class=\"max-h-80 overflow-y-auto border border-stone-200 rounded-2xl divide-y divide-stone-100\">\n        ").concat(DB.camps.map(function (c) {
    return "\n          <div class=\"px-3.5 py-2 flex items-center justify-between gap-3 bg-white hover:bg-stone-50\">\n            <div class=\"font-bold text-slate-800 truncate\">\n              <span class=\"inline-block w-2.5 h-2.5 rounded-full mr-1.5\" style=\"background:".concat(esc(c.MaMauAo), "\"><\/span>").concat(esc(c.TenTrai), "\n            <\/div>\n            <input type=\"text\" list=\"dlModalDanTocVN\" data-dt-camp=\"").concat(c.MaTrai, "\" value=\"").concat(esc(c.DanTocBocTham || ''), "\" placeholder=\"Ch\u1ECDn / nh\u1EADp t\xEAn d\xE2n t\u1ED9c...\" class=\"w-48 border border-purple-300 rounded-xl px-3 py-1.5 font-extrabold text-purple-900 bg-purple-50/40 focus:border-purple-700 focus:outline-none\">\n          <\/div>\n        ");
  }).join(''), "\n      <\/div>\n    <\/div>"), "<button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-bold\">H\u1EE7y<\/button>\n     <button type=\"button\" onclick=\"saveCampEthnicDrawModal()\" class=\"px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-extrabold\">L\u01B0u k\u1EBFt qu\u1EA3 B\u1ED1c th\u0103m D\xE2n t\u1ED9c<\/button>", 'max-w-2xl');
}
function randomDrawEthnicCostumesForCamps(redrawAll) {
  var inputs = Array.from(document.querySelectorAll('input[data-dt-camp]'));
  if (!inputs.length) return;
  var used = {};
  if (!redrawAll) {
    inputs.forEach(function (inp) {
      var v = inp.value.trim();
      if (v) used[v.toLowerCase()] = true;
    });
  }
  var pool = DANH_SACH_DAN_TOC_VN.filter(function (dt) {
    return !used[dt.toLowerCase()];
  });
  for (var i = pool.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  var ptr = 0;
  inputs.forEach(function (inp) {
    if (redrawAll || !inp.value.trim()) {
      if (ptr < pool.length) {
        inp.value = pool[ptr++];
      }
    }
  });
  if (typeof confetti === 'function') confetti({
    particleCount: 65,
    spread: 65,
    origin: {
      y: 0.65
    }
  });
}
function saveCampEthnicDrawModal() {
  if (!isAdminUser()) return;
  document.querySelectorAll('input[data-dt-camp]').forEach(function (inp) {
    var ma = inp.dataset.dtCamp;
    var camp = DB.camps.find(function (c) {
      return c.MaTrai === ma;
    });
    if (camp) camp.DanTocBocTham = inp.value.trim();
  });
  persistDb({
    saveCamps: true
  });
  closeModal();
  renderCurrentAndGlobal();
  showToast('Đã lưu kết quả Bốc thăm Trang phục Dân tộc cho 15 Tiểu trại!');
}
function openEditCampModal(maTrai) {
  if (!canEditCampStaffing()) {
    showToast('Phần Tiểu trại ở chế độ chỉ xem, chỉ Admin mới có quyền cập nhật phân công!', 'error');
    return;
  }
  var c = DB.camps.find(function (x) {
    return x.MaTrai === maTrai;
  });
  if (!c) return;
  var canAll = getUserPerms().manage_camps;
  var members = DB.regs.filter(function (r) {
    return r.MaTrai === maTrai;
  });
  var buildRoleRow = function buildRoleRow(id, label, labelColor, val, disabled, defaultTab) {
    return "\n    <div>\n      <div class=\"flex items-center justify-between mb-1\">\n        <label class=\"font-bold ".concat(labelColor, "\">").concat(label, "<\/label>\n        ").concat(disabled ? '' : "<button type=\"button\" onclick=\"openInlineStaffPicker('".concat(id, "', '").concat(c.MaTrai, "', '").concat(label, "', '").concat(defaultTab, "')\" class=\"text-[11px] px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 text-red-900 font-bold\">Ch\u1ECDn t\u1EEB DS<\/button>"), "\n      <\/div>\n      <input type=\"text\" list=\"dlMasterMssvLookup\" id=\"").concat(id, "\" value=\"").concat(esc(val || ''), "\" ").concat(disabled ? 'disabled' : '', " oninput=\"renderModalFieldHint('").concat(id, "')\" onchange=\"resolveModalStaffInput('").concat(id, "')\" placeholder=\"Nh\u1EADp MSSV ho\u1EB7c h\u1ECD t\xEAn...\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5 bg-white font-semibold focus:border-red-600 focus:outline-none\">\n      <div id=\"hint_").concat(id, "\" class=\"text-[10px] mt-0.5 leading-tight\"><\/div>\n    <\/div>");
  };
  openModal("Ph\xE2n c\xF4ng Nh\xE2n s\u1EF1 & C\u1EADp nh\u1EADt theo MSSV \u2013 ".concat(c.MaTrai), "<div class=\"space-y-3.5 text-xs\">\n      \n      <div id=\"inlineStaffPickerDrawer\" class=\"hidden p-3 rounded-2xl bg-amber-50 border-2 border-red-400 space-y-2 shadow-md\">\n        <div class=\"flex items-center justify-between gap-2 flex-wrap\">\n          <div class=\"font-extrabold text-red-900\">Ch\u1ECDn nh\xE2n s\u1EF1 cho: <span id=\"lblInlinePickerRole\" class=\"underline\"><\/span><\/div>\n          <button type=\"button\" onclick=\"document.getElementById('inlineStaffPickerDrawer').classList.add('hidden')\" class=\"text-stone-500 hover:text-red-700 font-bold\">\u0110\xF3ng \u2715<\/button>\n        <\/div>\n        <div class=\"flex items-center gap-1.5 flex-wrap\">\n          <button type=\"button\" id=\"btnPickSrc_camp\" onclick=\"setInlinePickerSource('camp')\">Tr\u1EA1i sinh ".concat(c.MaTrai, " (").concat(members.length, ")<\/button>\n          <button type=\"button\" id=\"btnPickSrc_master\" onclick=\"setInlinePickerSource('master')\">To\xE0n b\u1ED9 DataSinhVien (").concat(DB.students.length, ")<\/button>\n          <button type=\"button\" id=\"btnPickSrc_btc\" onclick=\"setInlinePickerSource('btc')\">Danh s\xE1ch BTC / \u0110i\u1EC1u h\xE0nh<\/button>\n        <\/div>\n        <input type=\"text\" id=\"inpInlinePickerSearch\" oninput=\"renderInlineStaffPickerList()\" placeholder=\"G\xF5 MSSV, h\u1ECD t\xEAn, ph\xF2ng \u1EDF, khoa/ng\xE0nh \u0111\u1EC3 l\u1ECDc ngay...\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5 bg-white\">\n        <div id=\"inlineStaffPickerRows\" class=\"max-h-44 overflow-y-auto bg-white rounded-xl border border-stone-200 divide-y divide-stone-100\"><\/div>\n      <\/div>\n\n      <div class=\"grid grid-cols-1 sm:grid-cols-3 gap-2.5\">\n        <div class=\"sm:col-span-1\">\n          <label class=\"block font-bold mb-1\">T\xEAn Ti\u1EC3u tr\u1EA1i (Lo\xE0i hoa)<\/label>\n          <input type=\"text\" id=\"edCampName\" value=\"").concat(esc(c.TenTrai), "\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5 font-semibold\">\n        <\/div>\n        <div>\n          <label class=\"block font-bold mb-1 text-blue-700\">Ch\u1EC9 ti\xEAu t\u1ED1i \u0111a Nam<\/label>\n          <input type=\"number\" id=\"edCampNam\" value=\"").concat(c.MaxNam, "\" ").concat(canAll ? '' : 'disabled', " class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n        <\/div>\n        <div>\n          <label class=\"block font-bold mb-1 text-pink-700\">Ch\u1EC9 ti\xEAu t\u1ED1i \u0111a N\u1EEF<\/label>\n          <input type=\"number\" id=\"edCampNu\" value=\"").concat(c.MaxNu, "\" ").concat(canAll ? '' : 'disabled', " class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n        <\/div>\n      <\/div>\n\n      \n      <div class=\"p-3.5 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-2.5\">\n        <div class=\"font-extrabold text-blue-900\">I. BAN PH\u1EE4 TR\xC1CH TR\u1EA0I (01 Th\u1EA7y/C\xF4 \u2022 01 SV th\u1EF1c t\u1EADp \u2022 T\u1ED1i \u0111a 03 Th\xE0nh vi\xEAn BTC)<\/div>\n        <div class=\"grid grid-cols-1 sm:grid-cols-2 gap-2.5\">\n          <div>\n            <label class=\"block font-bold mb-1\">1. Th\u1EA7y/C\xF4 ph\u1EE5 tr\xE1ch (01)<\/label>\n            <input type=\"text\" id=\"edCampGV\" value=\"").concat(esc(c.ThayCoPhuTrach || ''), "\" ").concat(canAll ? '' : 'disabled', " placeholder=\"Nh\u1EADp h\u1ECD t\xEAn Th\u1EA7y/C\xF4...\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5 bg-white font-semibold\">\n          <\/div>\n          ").concat(buildRoleRow('edCampSVTT', '2. SV thực tập phụ trách (01)', 'text-slate-800', c.SVThucTap, !canAll, 'master'), "\n          ").concat(buildRoleRow('edCampBTC1', '3. Thành viên BTC phụ trách 1', 'text-blue-900', c.BTCPhuTrach1 || c.BTCPhuTrach, !canAll, 'btc'), "\n          ").concat(buildRoleRow('edCampBTC2', '4. Thành viên BTC phụ trách 2', 'text-blue-900', c.BTCPhuTrach2, !canAll, 'btc'), "\n          <div class=\"sm:col-span-2\">\n            ").concat(buildRoleRow('edCampBTC3', '5. Thành viên BTC phụ trách 3 (Tối đa 3 TV BTC/trại)', 'text-blue-900', c.BTCPhuTrach3, !canAll, 'btc'), "\n          <\/div>\n        <\/div>\n      <\/div>\n\n      \n      <div class=\"p-3.5 rounded-2xl bg-red-50/60 border border-red-200 space-y-2.5\">\n        <div class=\"flex items-center justify-between flex-wrap gap-1\">\n          <span class=\"font-extrabold text-red-900\">II. BAN \u0110I\u1EC0U H\xC0NH TR\u1EA0I (01 Tr\u1EA1i tr\u01B0\u1EDFng \u2022 S\u0110T Tr\u1EA1i tr\u01B0\u1EDFng \u2022 T\u1ED1i \u0111a 03 Tr\u1EA1i ph\xF3 \u2022 01 Th\u1EE7 qu\u1EF9)<\/span>\n          <span class=\"text-[11px] text-red-700 font-semibold\">Nh\u1EADp MSSV t\u1EF1 l\u1EA5y t\u1EEB DataSinhVien ho\u1EB7c b\u1EA5m \"Ch\u1ECDn t\u1EEB DS\"<\/span>\n        <\/div>\n        <div class=\"grid grid-cols-1 sm:grid-cols-2 gap-2.5\">\n          ").concat(buildRoleRow('edCampTT', '5. Trại trưởng (01)', 'text-red-800', c.TraiTruong, false, members.length ? 'camp' : 'master'), "\n          <div>\n            <label class=\"block font-bold text-red-800 mb-1\">S\u1ED1 \u0111i\u1EC7n tho\u1EA1i Tr\u1EA1i tr\u01B0\u1EDFng (t\u1EF1 l\u1EA5y theo MSSV ho\u1EB7c nh\u1EADp tay)<\/label>\n            <input type=\"tel\" id=\"edCampTTSdt\" value=\"").concat(esc(getCampLeaderPhone(c)), "\" placeholder=\"VD: 0901234567...\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5 bg-white font-semibold focus:border-red-600 focus:outline-none\">\n          <\/div>\n          ").concat(buildRoleRow('edCampThuQuy', '6. Thủ quỹ tiểu trại (01)', 'text-amber-900', c.ThuQuy, false, members.length ? 'camp' : 'master'), "\n          ").concat(buildRoleRow('edCampTP1', '7. Trại phó 1', 'text-slate-800', c.TraiPho1, false, members.length ? 'camp' : 'master'), "\n          ").concat(buildRoleRow('edCampTP2', '8. Trại phó 2', 'text-slate-800', c.TraiPho2, false, members.length ? 'camp' : 'master'), "\n          <div class=\"sm:col-span-2\">\n            ").concat(buildRoleRow('edCampTP3', '9. Trại phó 3 (Tối đa 3 Trại phó)', 'text-slate-800', c.TraiPho3, false, members.length ? 'camp' : 'master'), "\n          <\/div>\n        <\/div>\n        <label class=\"inline-flex items-center gap-2 pt-1 cursor-pointer text-[11px] font-semibold text-slate-700\">\n          <input type=\"checkbox\" id=\"edCampAutoRegExec\" checked class=\"w-4 h-4 accent-red-700 rounded\">\n          <span>T\u1EF1 \u0111\u1ED9ng \u0111\u0103ng k\xFD Tr\u1EA1i tr\u01B0\u1EDFng, Tr\u1EA1i ph\xF3, Th\u1EE7 qu\u1EF9 (n\u1EBFu c\xF3 MSSV trong DataSinhVien) v\xE0o Danh s\xE1ch Tr\u1EA1i sinh c\u1EE7a ").concat(c.MaTrai, "<\/span>\n        <\/label>\n      <\/div>\n\n      <div class=\"grid grid-cols-1 sm:grid-cols-3 gap-2.5\">\n        <div>\n          <label class=\"block font-bold mb-1\">T\xEAn m\xE0u \xE1o<\/label>\n          <input type=\"text\" id=\"edCampColorName\" value=\"").concat(esc(c.MauAo), "\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n        <\/div>\n        <div>\n          <label class=\"block font-bold mb-1\">M\xE3 m\xE0u<\/label>\n          <input type=\"color\" id=\"edCampColorHex\" value=\"").concat(esc(c.MaMauAo), "\" class=\"w-full h-9 border border-stone-300 rounded-xl p-1\">\n        <\/div>\n        <div>\n          <label class=\"block font-bold mb-1\">V\u1ECB tr\xED khu v\u1EF1c<\/label>\n          <input type=\"text\" id=\"edCampNote\" value=\"").concat(esc(c.GhiChu), "\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n        <\/div>\n        <div class=\"sm:col-span-1\">\n          <label class=\"block font-bold mb-1 text-purple-800\">Trang ph\u1EE5c D\xE2n t\u1ED9c (B\u1ED1c th\u0103m)<\/label>\n          <input type=\"text\" list=\"dlDanTocVN\" id=\"edCampDanToc\" value=\"").concat(esc(c.DanTocBocTham || ''), "\" placeholder=\"VD: Th\xE1i, T\xE0y, H'M\xF4ng...\" class=\"w-full border border-purple-300 rounded-xl px-3 py-1.5 font-bold text-purple-900 bg-purple-50/40\">\n        <\/div>\n        <div class=\"sm:col-span-2\">\n          <label class=\"block font-bold mb-1 text-blue-700\">Link nh\xF3m Zalo Ti\u1EC3u tr\u1EA1i<\/label>\n          <input type=\"url\" id=\"edCampZalo\" value=\"").concat(esc(c.LinkZalo), "\" placeholder=\"https://zalo.me/g/...\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n        <\/div>\n      <\/div>\n    <\/div>"), "<button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-bold\">H\u1EE7y<\/button>\n     <button type=\"button\" onclick=\"saveEditedCamp('".concat(c.MaTrai, "')\" class=\"px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold\">L\u01B0u ph\xE2n c\xF4ng & c\u1EA5u h\xECnh<\/button>"), 'max-w-2xl');
  refreshMasterMssvDatalist();
  ['edCampSVTT', 'edCampBTC1', 'edCampBTC2', 'edCampBTC3', 'edCampTT', 'edCampThuQuy', 'edCampTP1', 'edCampTP2', 'edCampTP3'].forEach(renderModalFieldHint);
}
function normalizeStaffValueFromInputId(id) {
  var el = document.getElementById(id);
  if (!el) return '';
  var raw = el.value.trim();
  if (!raw) return '';
  var sv = findStudentInMasterByMssvOrRaw(raw);
  return sv ? formatStudentDisplayWithMssv(sv) : raw;
}
function saveEditedCamp(maTrai) {
  if (!canEditCampStaffing()) {
    showToast('Phần Tiểu trại ở chế độ chỉ xem, chỉ Admin mới có quyền lưu phân công!', 'error');
    return;
  }
  var c = DB.camps.find(function (x) {
    return x.MaTrai === maTrai;
  });
  if (!c) return;
  c.TenTrai = document.getElementById('edCampName').value.trim() || c.TenTrai;
  if (getUserPerms().manage_camps) {
    c.MaxNam = Math.max(0, Number(document.getElementById('edCampNam').value) || 0);
    c.MaxNu = Math.max(0, Number(document.getElementById('edCampNu').value) || 0);
    c.ThayCoPhuTrach = document.getElementById('edCampGV').value.trim();
    c.SVThucTap = normalizeStaffValueFromInputId('edCampSVTT');
    c.BTCPhuTrach1 = normalizeStaffValueFromInputId('edCampBTC1');
    c.BTCPhuTrach2 = normalizeStaffValueFromInputId('edCampBTC2');
    c.BTCPhuTrach3 = normalizeStaffValueFromInputId('edCampBTC3');
  }
  c.TraiTruong = normalizeStaffValueFromInputId('edCampTT');
  var sdtTtEl = document.getElementById('edCampTTSdt');
  if (sdtTtEl) {
    c.SDTTraiTruong = sdtTtEl.value.trim();
  }
  if (!c.SDTTraiTruong) {
    var svTt = findStudentInMasterByMssvOrRaw(c.TraiTruong);
    if (svTt && svTt.SDT) c.SDTTraiTruong = String(svTt.SDT).trim();
  }
  c.ThuQuy = normalizeStaffValueFromInputId('edCampThuQuy');
  c.TraiPho1 = normalizeStaffValueFromInputId('edCampTP1');
  c.TraiPho2 = normalizeStaffValueFromInputId('edCampTP2');
  c.TraiPho3 = normalizeStaffValueFromInputId('edCampTP3');
  c.MauAo = document.getElementById('edCampColorName').value.trim();
  c.MaMauAo = document.getElementById('edCampColorHex').value;
  c.LinkZalo = document.getElementById('edCampZalo').value.trim();
  var dtEl = document.getElementById('edCampDanToc');
  if (dtEl) c.DanTocBocTham = dtEl.value.trim();
  c.GhiChu = document.getElementById('edCampNote').value.trim();
  var autoRegChk = document.getElementById('edCampAutoRegExec');
  var autoAdded = 0;
  if (!autoRegChk || autoRegChk.checked) {
    [c.TraiTruong, c.TraiPho1, c.TraiPho2, c.TraiPho3, c.ThuQuy].forEach(function (val) {
      if (val && ensureStaffRegisteredInCampIfChecked(c.MaTrai, val)) autoAdded++;
    });
  }
  persistDb({
    saveCamps: true
  });
  closeModal();
  renderCurrentAndGlobal();
  showToast("\u0110\xE3 l\u01B0u nh\xE2n s\u1EF1 ".concat(c.TenTrai).concat(autoAdded > 0 ? " (t\u1EF1 \u0111\u1ED9ng ghi nh\u1EADn ".concat(autoAdded, " th\xE0nh vi\xEAn B\u0110H v\xE0o DS Tr\u1EA1i sinh)") : '', "!"));
}
var QUICK_ROLE_SOURCE = 'master';
function openQuickRoleByMssvModal() {
  var prefillCamp = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : '';
  var prefillRole = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 'TraiTruong';
  var prefillMssv = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : '';
  if (!canEditCampStaffing()) {
    showToast('Phần Tiểu trại ở chế độ chỉ xem, chỉ Admin mới có quyền cập nhật phân công!', 'error');
    return;
  }
  var perms = getUserPerms();
  var allowedCamps = DB.camps.filter(function (c) {
    return perms.manage_camps || perms.edit_own_camp && canUserViewCamp(c.MaTrai);
  });
  if (!allowedCamps.length) {
    showToast('Tài khoản của bạn không có quyền cập nhật nhân sự tiểu trại!', 'error');
    return;
  }
  var initCamp = prefillCamp && allowedCamps.some(function (c) {
    return c.MaTrai === prefillCamp;
  }) ? prefillCamp : allowedCamps[0].MaTrai;
  var roleOptions = [{
    k: 'TraiTruong',
    label: 'Trại trưởng (01)'
  }, {
    k: 'TraiPho1',
    label: 'Trại phó 1'
  }, {
    k: 'TraiPho2',
    label: 'Trại phó 2'
  }, {
    k: 'TraiPho3',
    label: 'Trại phó 3 (Tối đa 3)'
  }, {
    k: 'ThuQuy',
    label: 'Thủ quỹ tiểu trại (01)'
  }].concat(_toConsumableArray(perms.manage_camps ? [{
    k: 'BTCPhuTrach1',
    label: 'Thành viên BTC phụ trách 1'
  }, {
    k: 'BTCPhuTrach2',
    label: 'Thành viên BTC phụ trách 2'
  }, {
    k: 'BTCPhuTrach3',
    label: 'Thành viên BTC phụ trách 3 (Tối đa 3)'
  }, {
    k: 'SVThucTap',
    label: 'Sinh viên thực tập phụ trách (01)'
  }] : []));
  openModal('Cập nhật Trại trưởng, Trại phó, BTC từ Danh sách & MSSV', "<div class=\"space-y-3.5 text-xs\">\n      <div class=\"grid grid-cols-1 sm:grid-cols-2 gap-2.5\">\n        <div>\n          <label class=\"block font-bold text-slate-700 mb-1\">1. Ch\u1ECDn Ti\u1EC3u tr\u1EA1i<\/label>\n          <select id=\"qrCampSel\" onchange=\"renderQuickRoleModalState()\" class=\"w-full border border-stone-300 rounded-xl px-3 py-2 font-bold text-red-800 bg-red-50/40\">\n            ".concat(allowedCamps.map(function (c) {
    return "<option value=\"".concat(c.MaTrai, "\" ").concat(c.MaTrai === initCamp ? 'selected' : '', ">").concat(esc(c.TenTrai), "<\/option>");
  }).join(''), "\n          <\/select>\n        <\/div>\n        <div>\n          <label class=\"block font-bold text-slate-700 mb-1\">2. Ch\u1ECDn Ch\u1EE9c v\u1EE5 c\u1EA7n b\u1ED5 nhi\u1EC7m / c\u1EADp nh\u1EADt<\/label>\n          <select id=\"qrRoleSel\" onchange=\"renderQuickRoleModalState()\" class=\"w-full border border-stone-300 rounded-xl px-3 py-2 font-bold text-slate-800 bg-white\">\n            ").concat(roleOptions.map(function (r) {
    return "<option value=\"".concat(r.k, "\" ").concat(r.k === prefillRole ? 'selected' : '', ">").concat(esc(r.label), "<\/option>");
  }).join(''), "\n          <\/select>\n        <\/div>\n      <\/div>\n\n      <div id=\"qrCurrentRosterBox\" class=\"p-3 rounded-xl bg-stone-50 border border-stone-200 text-[11px] leading-relaxed\"><\/div>\n\n      <div class=\"p-3.5 rounded-2xl bg-amber-50/80 border border-amber-300 space-y-2.5\">\n        <label class=\"block font-extrabold text-red-900\">3. Nh\u1EADp MSSV \u0111\u1EC3 t\u1EF1 \u0111\u1ED9ng l\u1EA5y th\xF4ng tin t\u1EEB DataSinhVien (ho\u1EB7c ch\u1ECDn \u1EDF danh s\xE1ch b\xEAn d\u01B0\u1EDBi)<\/label>\n        <input type=\"text\" id=\"qrMssvInput\" value=\"").concat(esc(prefillMssv || ''), "\" oninput=\"renderQuickRoleModalState()\" placeholder=\"Nh\u1EADp MSSV (VD: 4901104001 ho\u1EB7c 49.01.104.001) ho\u1EB7c h\u1ECD t\xEAn...\" class=\"w-full border-2 border-red-400 rounded-xl px-3.5 py-2 text-sm font-bold bg-white focus:outline-none\">\n        <div id=\"qrMatchedProfileCard\"><\/div>\n      <\/div>\n\n      <div class=\"space-y-2\">\n        <div class=\"flex items-center justify-between gap-2 flex-wrap\">\n          <span class=\"font-bold text-slate-700\">Ch\u1ECDn tr\u1EF1c ti\u1EBFp t\u1EEB danh s\xE1ch:<\/span>\n          <div class=\"inline-flex gap-1 bg-stone-100 p-1 rounded-xl\">\n            <button type=\"button\" id=\"qrSrcBtn_master\" onclick=\"setQuickRoleSource('master')\" class=\"px-2.5 py-1 rounded-lg text-[11px] font-bold\">DataSinhVien (").concat(DB.students.length, ")<\/button>\n            <button type=\"button\" id=\"qrSrcBtn_camp\" onclick=\"setQuickRoleSource('camp')\" class=\"px-2.5 py-1 rounded-lg text-[11px] font-bold\">Tr\u1EA1i sinh ti\u1EC3u tr\u1EA1i<\/button>\n            <button type=\"button\" id=\"qrSrcBtn_btc\" onclick=\"setQuickRoleSource('btc')\" class=\"px-2.5 py-1 rounded-lg text-[11px] font-bold\">DS T\xE0i kho\u1EA3n BTC<\/button>\n          <\/div>\n        <\/div>\n        <div id=\"qrCandidateList\" class=\"max-h-44 overflow-y-auto border border-stone-200 rounded-xl divide-y divide-stone-100 bg-white\"><\/div>\n      <\/div>\n\n      <label class=\"inline-flex items-center gap-2 cursor-pointer text-[11px] font-semibold text-slate-700\">\n        <input type=\"checkbox\" id=\"qrAutoRegCamper\" checked class=\"w-4 h-4 accent-red-700 rounded\">\n        <span>N\u1EBFu b\u1ED5 nhi\u1EC7m Tr\u1EA1i tr\u01B0\u1EDFng / Tr\u1EA1i ph\xF3 / Th\u1EE7 qu\u1EF9 ch\u01B0a \u0111\u0103ng k\xFD tr\u1EA1i, t\u1EF1 \u0111\u1ED9ng th\xEAm v\xE0o Danh s\xE1ch Tr\u1EA1i sinh c\u1EE7a ti\u1EC3u tr\u1EA1i n\xE0y<\/span>\n      <\/label>\n    <\/div>"), "<button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-bold\">\u0110\xF3ng<\/button>\n     <button type=\"button\" onclick=\"submitQuickRoleByMssv()\" class=\"px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold\">C\u1EADp nh\u1EADt ch\u1EE9c v\u1EE5 ngay<\/button>", 'max-w-2xl');
  QUICK_ROLE_SOURCE = 'master';
  renderQuickRoleModalState();
}
function setQuickRoleSource(src) {
  QUICK_ROLE_SOURCE = src;
  renderQuickRoleModalState();
}
function selectQuickRoleCandidate(mssvOrName) {
  var inp = document.getElementById('qrMssvInput');
  if (inp) {
    inp.value = mssvOrName;
    renderQuickRoleModalState();
  }
}
function renderQuickRoleModalState() {
  var campSel = document.getElementById('qrCampSel');
  var roleSel = document.getElementById('qrRoleSel');
  var inp = document.getElementById('qrMssvInput');
  if (!campSel || !roleSel || !inp) return;
  var c = DB.camps.find(function (x) {
    return x.MaTrai === campSel.value;
  });
  if (c) {
    document.getElementById('qrCurrentRosterBox').innerHTML = "<div class=\"font-bold text-slate-800 mb-1\">Nh\xE2n s\u1EF1 hi\u1EC7n t\u1EA1i c\u1EE7a ".concat(esc(c.TenTrai), ":<\/div>") + "<div class=\"grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5\">" + "<div>\u2022 <b>BTC:<\/b> ".concat(esc([c.BTCPhuTrach1, c.BTCPhuTrach2, c.BTCPhuTrach3].filter(Boolean).join(' • ') || '-'), "<\/div>") + "<div>\u2022 <b>SVTT:<\/b> ".concat(esc(c.SVThucTap || '-'), "<\/div>") + "<div>\u2022 <b>Tr\u1EA1i tr\u01B0\u1EDFng:<\/b> <span class=\"text-red-800 font-bold\">".concat(esc(c.TraiTruong || '-'), "<\/span> | <b>Th\u1EE7 qu\u1EF9:<\/b> ").concat(esc(c.ThuQuy || '-'), "<\/div>") + "<div>\u2022 <b>Tr\u1EA1i ph\xF3:<\/b> ".concat(esc([c.TraiPho1, c.TraiPho2, c.TraiPho3].filter(Boolean).join(', ') || '-'), "<\/div>") + "<\/div>";
  }
  ['master', 'camp', 'btc'].forEach(function (k) {
    var b = document.getElementById('qrSrcBtn_' + k);
    if (b) b.className = 'px-2.5 py-1 rounded-lg text-[11px] font-bold ' + (QUICK_ROLE_SOURCE === k ? 'bg-red-700 text-white' : 'text-stone-600 hover:bg-stone-200');
  });
  var raw = inp.value.trim();
  var sv = findStudentInMasterByMssvOrRaw(raw);
  var card = document.getElementById('qrMatchedProfileCard');
  if (sv) {
    var existingReg = DB.regs.find(function (r) {
      return normMssvClient(r.MSSV) === normMssvClient(sv.MSSV) || r.Email.toLowerCase() === sv.Email.toLowerCase();
    });
    card.innerHTML = "<div class=\"p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 space-y-1\">\n      <div class=\"flex items-center justify-between flex-wrap gap-1\">\n        <span class=\"font-extrabold text-xs\">\u2713 \u0110\xE3 l\u1EA5y t\u1EEB DataSinhVien: ".concat(esc(sv.HoTen), " (").concat(esc(sv.MSSV), ")<\/span>\n        <span class=\"px-2 py-0.5 rounded-full text-[10px] font-bold ").concat(existingReg ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800', "\">").concat(existingReg ? 'Trại sinh ' + existingReg.MaTrai : 'Chưa đăng ký trại', "<\/span>\n      <\/div>\n      <div class=\"text-[11px]\">Gi\u1EDBi t\xEDnh: <b>").concat(esc(sv.GioiTinh), "<\/b> \u2022 Ph\xF2ng: <b>").concat(esc(sv.PhongO || '-'), "<\/b> \u2022 Khoa/Ng\xE0nh: <b>").concat(esc(sv.NganhHoc || sv.Khoa || '-'), "<\/b>").concat(sv.SDT ? " \u2022 S\u0110T: <b>".concat(esc(sv.SDT), "<\/b>") : '', "<\/div>\n      <div class=\"text-[11px] text-stone-600\">Email: ").concat(esc(sv.Email), " ").concat(sv.Lop ? "\u2022 L\u1EDBp: ".concat(esc(sv.Lop)) : '', "<\/div>\n    <\/div>");
  } else if (raw) {
    card.innerHTML = "<div class=\"p-2.5 rounded-xl bg-white border border-stone-200 text-stone-600 text-[11px]\">Ch\u01B0a kh\u1EDBp MSSV ch\xEDnh x\xE1c trong DataSinhVien \u2014 b\u1EA1n c\xF3 th\u1EC3 b\u1EA5m <b>Ch\u1ECDn<\/b> \u1EDF danh s\xE1ch b\xEAn d\u01B0\u1EDBi ho\u1EB7c l\u01B0u tr\u1EF1c ti\u1EBFp t\xEAn <b>\"".concat(esc(raw), "\"<\/b>.<\/div>");
  } else {
    card.innerHTML = "<div class=\"text-[11px] text-stone-500\">H\xE3y g\xF5 MSSV (c\xF3 ho\u1EB7c kh\xF4ng c\xF3 d\u1EA5u ch\u1EA5m, VD: <code>4901104001<\/code>) ho\u1EB7c ch\u1ECDn 1 d\xF2ng b\xEAn d\u01B0\u1EDBi.<\/div>";
  }
  var qLower = raw.toLowerCase();
  var qMssv = normMssvClient(raw);
  var regMap = {};
  DB.regs.forEach(function (r) {
    regMap[normMssvClient(r.MSSV) || r.Email.toLowerCase()] = r.MaTrai;
  });
  var rows = [];
  if (QUICK_ROLE_SOURCE === 'camp') {
    rows = DB.regs.filter(function (r) {
      return r.MaTrai === campSel.value;
    }).map(function (r) {
      var fullSv = findStudentInMasterByMssvOrRaw(r.MSSV) || r;
      return {
        pickVal: fullSv.MSSV || fullSv.HoTen,
        title: "".concat(fullSv.HoTen, " (").concat(fullSv.MSSV, ")"),
        sub: "Tr\u1EA1i sinh ".concat(r.MaTrai, " \u2022 ").concat(fullSv.GioiTinh, " \u2022 ").concat(fullSv.PhongO || '', " \u2022 ").concat(fullSv.NganhHoc || '').concat(fullSv.SDT ? ' • ' + fullSv.SDT : ''),
        hay: "".concat(fullSv.MSSV, " ").concat(normMssvClient(fullSv.MSSV), " ").concat(fullSv.HoTen, " ").concat(fullSv.PhongO, " ").concat(fullSv.NganhHoc).toLowerCase()
      };
    });
  } else if (QUICK_ROLE_SOURCE === 'btc') {
    rows = (DB.users || []).filter(function (u) {
      return u.Role !== 'trai_sinh';
    }).map(function (u) {
      return {
        pickVal: u.FullName,
        title: u.FullName,
        sub: "Username: ".concat(u.Username, " \u2022 ").concat(getRoleTitle(u.Role), " (").concat(u.MaTrai, ")"),
        hay: "".concat(u.Username, " ").concat(u.FullName, " ").concat(u.MaTrai).toLowerCase()
      };
    });
  } else {
    rows = DB.students.map(function (s) {
      var rc = regMap[normMssvClient(s.MSSV) || s.Email.toLowerCase()];
      return {
        pickVal: s.MSSV,
        title: "".concat(s.HoTen, " (").concat(s.MSSV, ")"),
        sub: "".concat(rc ? 'Trại sinh ' + rc : 'SV chưa ĐK', " \u2022 ").concat(s.GioiTinh, " \u2022 ").concat(s.PhongO || '', " \u2022 ").concat(s.NganhHoc || '').concat(s.SDT ? ' • ' + s.SDT : ''),
        hay: "".concat(s.MSSV, " ").concat(normMssvClient(s.MSSV), " ").concat(s.HoTen, " ").concat(s.PhongO, " ").concat(s.NganhHoc, " ").concat(s.SDT || '').toLowerCase()
      };
    });
  }
  var matchedRows = rows.filter(function (r) {
    return !qLower || r.hay.includes(qLower) || qMssv && r.hay.includes(qMssv.toLowerCase());
  }).slice(0, 35);
  document.getElementById('qrCandidateList').innerHTML = matchedRows.length ? matchedRows.map(function (r) {
    return "\n        <button type=\"button\" onclick=\"selectQuickRoleCandidate('".concat(esc(r.pickVal), "')\" class=\"w-full text-left px-3 py-2 hover:bg-red-50 flex items-center justify-between gap-2\">\n          <div>\n            <div class=\"font-bold text-slate-800 text-xs\">").concat(esc(r.title), "<\/div>\n            <div class=\"text-[11px] text-stone-500\">").concat(esc(r.sub), "<\/div>\n          <\/div>\n          <span class=\"px-2.5 py-0.5 rounded-lg bg-amber-100 text-red-900 font-extrabold text-[10px] shrink-0\">Ch\u1ECDn<\/span>\n        <\/button>\n      ");
  }).join('') : "<div class=\"p-3 text-center text-stone-400\">Kh\xF4ng c\xF3 d\u1EEF li\u1EC7u kh\u1EDBp b\u1ED9 l\u1ECDc.<\/div>";
}
function submitQuickRoleByMssv() {
  if (!canEditCampStaffing()) {
    showToast('Phần Tiểu trại ở chế độ chỉ xem, chỉ Admin mới có quyền lưu phân công!', 'error');
    return;
  }
  var maTrai = document.getElementById('qrCampSel').value;
  var roleKey = document.getElementById('qrRoleSel').value;
  var raw = document.getElementById('qrMssvInput').value.trim();
  var c = DB.camps.find(function (x) {
    return x.MaTrai === maTrai;
  });
  if (!c) return;
  if (!raw) {
    showToast('Vui lòng nhập MSSV hoặc chọn nhân sự từ danh sách!', 'error');
    return;
  }
  var sv = findStudentInMasterByMssvOrRaw(raw);
  var formatted = sv ? formatStudentDisplayWithMssv(sv) : raw;
  c[roleKey] = formatted;
  if (roleKey === 'TraiTruong' && sv && sv.SDT) {
    c.SDTTraiTruong = String(sv.SDT).trim();
  }
  var addedCamper = false;
  var execRoles = ['TraiTruong', 'TraiPho1', 'TraiPho2', 'TraiPho3', 'ThuQuy'];
  var autoChk = document.getElementById('qrAutoRegCamper');
  if (sv && execRoles.includes(roleKey) && (!autoChk || autoChk.checked)) {
    addedCamper = ensureStaffRegisteredInCampIfChecked(maTrai, formatted);
  }
  persistDb({
    saveCamps: true
  });
  renderCurrentAndGlobal();
  renderQuickRoleModalState();
  showToast("\u0110\xE3 c\u1EADp nh\u1EADt ".concat(formatted, " v\xE0o v\u1ECB tr\xED ").concat(roleKey, " c\u1EE7a ").concat(c.TenTrai).concat(addedCamper ? ' (đồng thời ghi nhận vào DS Trại sinh)' : '', "!"));
}
var SCHEDULE_SUB_VIEW = 'timeline';
function switchScheduleSubView(mode) {
  SCHEDULE_SUB_VIEW = mode;
  var isTl = mode === 'timeline';
  document.getElementById('schTimelineWrap').classList.toggle('hidden', !isTl);
  document.getElementById('schRulesWrap').classList.toggle('hidden', isTl);
  document.getElementById('btnSchViewTimeline').classList.toggle('active', isTl);
  document.getElementById('btnSchViewRules').classList.toggle('active', !isTl);
  if (!isTl) renderRulesCards();
}
function renderRulesCards() {
  var q = String((document.getElementById('inpSearchRules') || {}).value || '').trim().toLowerCase();
  var filtered = CONTEST_RULES_2027.filter(function (r) {
    return !q || (r.title + ' ' + r.badge + ' ' + r.body).toLowerCase().includes(q);
  });
  var box = document.getElementById('rulesGridContainer');
  if (!box) return;
  box.innerHTML = filtered.map(function (r) {
    return "\n    <div class=\"glass-card rounded-2xl p-4 space-y-2 border-l-4 border-l-red-700\">\n      <div class=\"flex items-start justify-between gap-2\">\n        <h4 class=\"text-xs sm:text-sm font-extrabold text-red-900\">".concat(esc(r.title), "<\/h4>\n        <span class=\"px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold whitespace-nowrap\">").concat(esc(r.badge), "<\/span>\n      <\/div>\n      <p class=\"text-xs text-stone-600 leading-relaxed\">").concat(esc(r.body), "<\/p>\n    <\/div>\n  ");
  }).join('') || '<div class="col-span-2 text-center text-xs text-stone-400 py-8">Không tìm thấy nội dung thể lệ phù hợp.<\/div>';
}
function applyDraft2027ScheduleConfirm() {
  askActionConfirm('Đồng bộ Chương trình & Thể lệ theo Dự thảo 2027', 'Hệ thống sẽ tự động cập nhật <b>19 mốc thời gian (19g00 ngày 30/12/2026 đến 01g30 ngày 01/01/2027)<\/b>, Chủ đề hội trại, Tên 15 trại loài hoa và danh mục 16 môn thi theo đúng Dự thảo mới (không làm mất danh sách sinh viên đã đăng ký). Tiếp tục?', 'Đồng bộ ngay', function () {
    autoApplyDraftProgram2027(DB, true);
    persistDb();
    renderCurrentAndGlobal();
    showToast('Đã đồng bộ tự động toàn bộ Chương trình & Thể lệ theo Dự thảo Trại Xuân 2027!');
  });
}
function renderSchedule() {
  var canEdit = !isCamperRoleUser() && getUserPerms().edit_schedule;
  document.getElementById('btnAddSchedule').classList.toggle('hidden', !canEdit);
  var liveItem = DB.lichTrinh.find(function (x) {
    return x.TrangThai === 'Đang diễn ra';
  }) || DB.lichTrinh.find(function (x) {
    return x.TrangThai === 'Chưa chạy';
  }) || DB.lichTrinh[0];
  document.getElementById('liveStageBanner').innerHTML = liveItem ? "\n    <div class=\"flex items-center gap-3\">\n      <span class=\"px-2.5 py-1 rounded-full bg-amber-400 text-red-950 text-[11px] font-black uppercase live-pulse\">".concat(liveItem.TrangThai === 'Đang diễn ra' ? '● ĐANG DIỄN RA TRÊN SÂN' : 'SẮP TIẾP THEO', "<\/span>\n      <div>\n        <div class=\"text-sm sm:text-base font-extrabold\">").concat(esc(liveItem.ThoiGian), " (").concat(esc(liveItem.Ngay), ") \u2014 ").concat(esc(liveItem.NoiDung), "<\/div>\n        <div class=\"text-xs text-amber-200\">\u0110\u01A1n v\u1ECB \u0111i\u1EC1u ph\u1ED1i: ").concat(esc(liveItem.PhuTrach), "<\/div>\n      <\/div>\n    <\/div>\n    <span class=\"text-xs text-amber-100 font-semibold\">Ho\xE0n th\xE0nh: ").concat(DB.lichTrinh.filter(function (x) {
    return x.TrangThai === 'Hoàn thành';
  }).length, "/").concat(DB.lichTrinh.length, " m\u1ED1c<\/span>\n  ") : '';
  var dayFlt = document.getElementById('fltScheduleDay').value;
  var stFlt = document.getElementById('fltScheduleStatus').value;
  var renderItem = function renderItem(x) {
    var badgeCls = x.TrangThai === 'Hoàn thành' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : x.TrangThai === 'Đang diễn ra' ? 'bg-amber-100 text-amber-900 border-amber-400 font-extrabold' : 'bg-stone-100 text-stone-600 border-stone-300';
    var ctrl = canEdit ? "<select onchange=\"updateScheduleState('".concat(x.ID, "', this.value)\" class=\"text-[11px] border rounded-lg px-2 py-1 ").concat(badgeCls, "\">\n          ").concat(['Chưa chạy', 'Đang diễn ra', 'Hoàn thành'].map(function (st) {
      return "<option value=\"".concat(st, "\" ").concat(x.TrangThai === st ? 'selected' : '', ">").concat(st, "<\/option>");
    }).join(''), "\n        <\/select>") : "<span class=\"px-2 py-0.5 rounded-full text-[11px] border ".concat(badgeCls, "\">").concat(esc(x.TrangThai), "<\/span>");
    return "<div class=\"p-3.5 hover:bg-stone-50 flex items-start justify-between gap-3 ".concat(x.TrangThai === 'Đang diễn ra' ? 'bg-amber-50/60' : '', "\">\n      <div class=\"space-y-0.5 min-w-0\">\n        <div class=\"text-xs font-extrabold text-red-700\">").concat(esc(x.ThoiGian), "<\/div>\n        <div class=\"text-xs font-semibold text-slate-800 leading-snug\">").concat(esc(x.NoiDung), "<\/div>\n        <div class=\"text-[11px] text-stone-500\">Ph\u1EE5 tr\xE1ch: ").concat(esc(x.PhuTrach), "<\/div>\n      <\/div>\n      <div class=\"flex items-center gap-1.5 shrink-0\">\n        ").concat(ctrl, "\n        ").concat(canEdit ? "<button type=\"button\" onclick=\"openScheduleModal('".concat(x.ID, "')\" class=\"p-1 text-stone-400 hover:text-blue-600\" title=\"S\u1EEDa m\u1ED1c\"><i data-lucide=\"pencil\" class=\"w-3.5 h-3.5\"><\/i><\/button>") : '', "\n      <\/div>\n    <\/div>");
  };
  var list30 = DB.lichTrinh.filter(function (x) {
    return x.Ngay.includes('30/12') && (dayFlt === 'ALL' || dayFlt === '30/12') && (stFlt === 'ALL' || x.TrangThai === stFlt);
  });
  var list31 = DB.lichTrinh.filter(function (x) {
    return x.Ngay.includes('31/12') && (dayFlt === 'ALL' || dayFlt === '31/12') && (stFlt === 'ALL' || x.TrangThai === stFlt);
  });
  var list01 = DB.lichTrinh.filter(function (x) {
    return x.Ngay.includes('01/01') && (dayFlt === 'ALL' || dayFlt === '01/01') && (stFlt === 'ALL' || x.TrangThai === stFlt);
  });
  document.getElementById('cntSch30').innerText = list30.length + ' mốc';
  document.getElementById('cntSch31').innerText = list31.length + ' mốc';
  document.getElementById('cntSch01').innerText = list01.length + ' mốc';
  document.getElementById('listSch30').innerHTML = list30.map(renderItem).join('') || '<div class="p-4 text-xs text-stone-400 text-center">Không có mốc phù hợp bộ lọc.<\/div>';
  document.getElementById('listSch31').innerHTML = list31.map(renderItem).join('') || '<div class="p-4 text-xs text-stone-400 text-center">Không có mốc phù hợp bộ lọc.<\/div>';
  document.getElementById('listSch01').innerHTML = list01.map(renderItem).join('') || '<div class="p-4 text-xs text-stone-400 text-center">Không có mốc phù hợp bộ lọc.<\/div>';
  if (SCHEDULE_SUB_VIEW === 'rules') renderRulesCards();
  refreshIcons();
}
function updateScheduleState(id, st) {
  var item = DB.lichTrinh.find(function (x) {
    return x.ID === id;
  });
  if (!item) return;
  item.TrangThai = st;
  persistDb();
  renderCurrentAndGlobal();
  showToast("\u0110\xE3 c\u1EADp nh\u1EADt \"".concat(item.ThoiGian, "\" \u2192 ").concat(st));
}
function openScheduleModal(id) {
  var item = id ? DB.lichTrinh.find(function (x) {
    return x.ID === id;
  }) : null;
  openModal(item ? 'Chỉnh sửa Mốc Chương trình' : 'Thêm Mốc Chương trình Mới', "<div class=\"space-y-3 text-xs\">\n      <div class=\"grid grid-cols-2 gap-2.5\">\n        <div>\n          <label class=\"block font-bold mb-1\">Ng\xE0y t\u1ED5 ch\u1EE9c<\/label>\n          <select id=\"schNgay\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n            <option value=\"30/12/2026\" ".concat(item && item.Ngay.includes('30/12') ? 'selected' : '', ">30/12/2026<\/option>\n            <option value=\"31/12/2026\" ").concat(!item || item.Ngay.includes('31/12') ? 'selected' : '', ">31/12/2026<\/option>\n            <option value=\"01/01/2027\" ").concat(item && item.Ngay.includes('01/01') ? 'selected' : '', ">01/01/2027<\/option>\n          <\/select>\n        <\/div>\n        <div>\n          <label class=\"block font-bold mb-1\">Khung gi\u1EDD<\/label>\n          <input type=\"text\" id=\"schGio\" value=\"").concat(esc(item ? item.ThoiGian : '08g30 – 09g30'), "\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n        <\/div>\n      <\/div>\n      <div>\n        <label class=\"block font-bold mb-1\">N\u1ED9i dung ho\u1EA1t \u0111\u1ED9ng<\/label>\n        <input type=\"text\" id=\"schNoiDung\" value=\"").concat(esc(item ? item.NoiDung : ''), "\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n      <\/div>\n      <div>\n        <label class=\"block font-bold mb-1\">\u0110\u01A1n v\u1ECB / Ti\u1EC3u ban ph\u1EE5 tr\xE1ch<\/label>\n        <input type=\"text\" id=\"schPhuTrach\" value=\"").concat(esc(item ? item.PhuTrach : 'BTC, 15 Tiểu trại'), "\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n      <\/div>\n    <\/div>"), "".concat(item ? "<button type=\"button\" onclick=\"deleteScheduleItem('".concat(item.ID, "')\" class=\"px-3 py-2 rounded-xl bg-red-100 text-red-700 text-xs font-bold mr-auto\">X\xF3a m\u1ED1c<\/button>") : '', "\n     <button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 text-stone-700 text-xs font-bold\">H\u1EE7y<\/button>\n     <button type=\"button\" onclick=\"saveScheduleModal('").concat(item ? item.ID : '', "')\" class=\"px-4 py-2 rounded-xl bg-red-700 text-white text-xs font-extrabold\">L\u01B0u l\u1ECBch tr\xECnh<\/button>"));
}
function saveScheduleModal(id) {
  var ngay = document.getElementById('schNgay').value;
  var gio = document.getElementById('schGio').value.trim();
  var nd = document.getElementById('schNoiDung').value.trim();
  var pt = document.getElementById('schPhuTrach').value.trim();
  if (!nd) {
    showToast('Vui lòng nhập nội dung chương trình!', 'error');
    return;
  }
  if (id) {
    var x = DB.lichTrinh.find(function (a) {
      return a.ID === id;
    });
    if (x) {
      x.Ngay = ngay;
      x.ThoiGian = gio;
      x.NoiDung = nd;
      x.PhuTrach = pt;
    }
  } else {
    DB.lichTrinh.push({
      ID: 'LT' + Date.now(),
      Ngay: ngay,
      ThoiGian: gio,
      NoiDung: nd,
      PhuTrach: pt,
      TrangThai: 'Chưa chạy'
    });
  }
  persistDb();
  closeModal();
  renderCurrentAndGlobal();
  showToast('Đã lưu mốc lịch trình!');
}
function deleteScheduleItem(id) {
  DB.lichTrinh = DB.lichTrinh.filter(function (x) {
    return x.ID !== id;
  });
  persistDb();
  closeModal();
  renderCurrentAndGlobal();
  showToast('Đã xóa mốc lịch trình.');
}
function switchScoringSubTab(stab) {
  APP.scoringSubTab = stab;
  document.querySelectorAll('#scoringSubTabs .subtab-btn').forEach(function (b) {
    b.classList.toggle('active', b.dataset.stab === stab);
  });
  renderScoringModule();
}
function renderScoringModule() {
  var stab = APP.scoringSubTab;
  var canScore = canEditTeamScoring();
  var btnSave = document.getElementById('btnSaveBatchScores');
  if (btnSave) btnSave.classList.toggle('hidden', !canScore);
  var infoBar = document.getElementById('scoringToolbarInfo');
  var tbl = document.getElementById('tblScoringMain');
  if (stab === 'cauhinh') {
    infoBar.innerHTML = "\n      <span><b>C\u1EA5u h\xECnh \u0111i\u1EC3m quy \u0111\u1ED5i Gi\u1EA3i To\xE0n \u0111o\xE0n<\/b> cho 16 m\xF4n thi H\u1ED9i tr\u1EA1i".concat(canScore ? ':' : ' (Chế độ chỉ xem):', "<\/span>\n      ").concat(canScore ? "<div class=\"flex items-center gap-1.5 flex-wrap\">\n        <span>\u0110i\u1EC1n nhanh:<\/span>\n        <input type=\"number\" id=\"quickAward1\" value=\"100\" class=\"w-14 border rounded px-1.5 py-0.5 text-center font-bold\">\n        <input type=\"number\" id=\"quickAward2\" value=\"85\" class=\"w-14 border rounded px-1.5 py-0.5 text-center font-bold\">\n        <input type=\"number\" id=\"quickAward3\" value=\"70\" class=\"w-14 border rounded px-1.5 py-0.5 text-center font-bold\">\n        <input type=\"number\" id=\"quickAwardKK\" value=\"55\" class=\"w-14 border rounded px-1.5 py-0.5 text-center font-bold\">\n        <input type=\"number\" id=\"quickAwardTG\" value=\"40\" class=\"w-14 border rounded px-1.5 py-0.5 text-center font-bold\">\n        <button type=\"button\" onclick=\"fillQuickAwardScale()\" class=\"px-2.5 py-1 rounded-lg bg-slate-800 text-white font-bold\">\xC1p d\u1EE5ng t\u1EA5t c\u1EA3 m\xF4n<\/button>\n      <\/div>" : '');
    tbl.innerHTML = "<thead class=\"bg-stone-100 text-stone-700 font-bold border-b border-stone-200 text-center\">\n      <tr><th class=\"py-2.5 px-3\">#<\/th><th class=\"py-2.5 px-3 text-left\">M\xF4n thi H\u1ED9i tr\u1EA1i<\/th><th>Gi\u1EA3i Nh\u1EA5t<\/th><th>Gi\u1EA3i Nh\xEC<\/th><th>Gi\u1EA3i Ba<\/th><th>Khuy\u1EBFn kh\xEDch<\/th><th>Tham gia<\/th><\/tr>\n    <\/thead><tbody class=\"divide-y divide-stone-100\">\n      ".concat(DB.cauHinhMonThi.map(function (m, i) {
      return "<tr data-cfg-mon=\"".concat(m.MaMon, "\" class=\"text-center\">\n        <td class=\"py-2 px-3\">").concat(i + 1, "<\/td>\n        <td class=\"py-2 px-3 text-left font-bold\">").concat(esc(m.TenMon), "<\/td>\n        <td class=\"py-2 px-2\"><input type=\"number\" data-cfg-k=\"DiemNhat\" value=\"").concat(m.DiemNhat, "\" ").concat(canScore ? '' : 'disabled', " class=\"w-16 border rounded-lg py-1 text-center font-bold\"><\/td>\n        <td class=\"py-2 px-2\"><input type=\"number\" data-cfg-k=\"DiemNhi\" value=\"").concat(m.DiemNhi, "\" ").concat(canScore ? '' : 'disabled', " class=\"w-16 border rounded-lg py-1 text-center font-bold\"><\/td>\n        <td class=\"py-2 px-2\"><input type=\"number\" data-cfg-k=\"DiemBa\" value=\"").concat(m.DiemBa, "\" ").concat(canScore ? '' : 'disabled', " class=\"w-16 border rounded-lg py-1 text-center font-bold\"><\/td>\n        <td class=\"py-2 px-2\"><input type=\"number\" data-cfg-k=\"DiemKK\" value=\"").concat(m.DiemKK, "\" ").concat(canScore ? '' : 'disabled', " class=\"w-16 border rounded-lg py-1 text-center font-bold\"><\/td>\n        <td class=\"py-2 px-2\"><input type=\"number\" data-cfg-k=\"DiemThamGia\" value=\"").concat(m.DiemThamGia, "\" ").concat(canScore ? '' : 'disabled', " class=\"w-16 border rounded-lg py-1 text-center font-bold\"><\/td>\n      <\/tr>");
    }).join(''), "\n    <\/tbody>");
    return;
  }
  if (stab === 'bgk100') {
    infoBar.innerHTML = "\n      <span><b>B\u1EA3ng \u0111i\u1EC3m chi ti\u1EBFt Ban Gi\xE1m Kh\u1EA3o (Thang 100 \u0111i\u1EC3m/m\xF4n)<\/b> \u2013 H\u1ED7 tr\u1EE3 t\u1EF1 \u0111\u1ED9ng x\u1EBFp Gi\u1EA3i Nh\u1EA5t (Top 1), Nh\xEC (Top 2), Ba (Top 3), Khuy\u1EBFn kh\xEDch (Top 4\u20135) sang b\u1EA3ng To\xE0n \u0111o\xE0n!<\/span>\n      ".concat(canScore ? "<button type=\"button\" onclick=\"autoConvertBgkToAwards()\" class=\"px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-red-950 font-extrabold\">\u26A1 T\u1EF1 \u0111\u1ED9ng quy \u0111\u1ED5i \u0111i\u1EC3m BGK sang Gi\u1EA3i To\xE0n \u0111o\xE0n<\/button>" : '');
    var cols = BGK_16_COLS.slice(0, 12);
    tbl.innerHTML = "<thead class=\"bg-stone-100 text-stone-700 font-bold border-b border-stone-200 text-center\">\n      <tr><th class=\"py-2.5 px-2.5 text-left\">Ti\u1EC3u tr\u1EA1i<\/th>".concat(cols.map(function (c) {
      return "<th class=\"py-2.5 px-1.5\">".concat(esc(c.l), "<\/th>");
    }).join(''), "<th class=\"py-2.5 px-2\">TB C\u1ED9ng<\/th><\/tr>\n    <\/thead><tbody class=\"divide-y divide-stone-100\">\n      ").concat(DB.camps.map(function (c) {
      var r = DB.diemThi.find(function (x) {
        return x.MaTrai === c.MaTrai;
      }) || {};
      var avg = (cols.reduce(function (s, col) {
        return s + (Number(r[col.k]) || 0);
      }, 0) / cols.length).toFixed(1);
      return "<tr data-bgk-trai=\"".concat(c.MaTrai, "\" class=\"hover:bg-stone-50 text-center\">\n          <td class=\"py-2 px-2.5 text-left font-bold whitespace-nowrap\">").concat(esc(c.MaTrai), "<\/td>\n          ").concat(cols.map(function (col) {
        return "<td class=\"py-1.5 px-1\"><input type=\"number\" min=\"0\" max=\"100\" data-bgk-k=\"".concat(col.k, "\" value=\"").concat(Number(r[col.k]) || 0, "\" ").concat(canScore ? '' : 'disabled', " class=\"w-14 border border-stone-300 rounded-lg py-1 text-center font-bold\"><\/td>");
      }).join(''), "\n          <td class=\"py-2 px-2 font-extrabold text-red-700\">").concat(avg, "<\/td>\n        <\/tr>");
    }).join(''), "\n    <\/tbody>");
    return;
  }
  if (stab === 'quatrinh' || stab === 'taphuan') {
    var _cols = stab === 'quatrinh' ? [{
      k: 'QT_TratTu',
      l: 'Trật tự'
    }, {
      k: 'QT_DiemCong',
      l: 'Điểm cộng (+)'
    }, {
      k: 'QT_DiemTru',
      l: 'Điểm trừ (-)'
    }, {
      k: 'QT_HoTroSe',
      l: 'Hỗ trợ Se'
    }, {
      k: 'QT_KichLua',
      l: 'Kịch lửa'
    }, {
      k: 'QT_VanNgheKM',
      l: 'Văn nghệ KM'
    }, {
      k: 'QT_DungTrai',
      l: 'Dựng trại (QT)'
    }] : [{
      k: 'TH_TDDNVN',
      l: 'TD ĐNVN'
    }, {
      k: 'TH_THSe',
      l: 'TH Semaphore'
    }, {
      k: 'TH_TDSemaphore',
      l: 'TD Semaphore'
    }, {
      k: 'TT_L1',
      l: 'Truyền thông L1'
    }, {
      k: 'TT_L2',
      l: 'Truyền thông L2'
    }];
    infoBar.innerHTML = "<span>".concat(stab === 'quatrinh' ? 'Nhập điểm Quá trình (cột Điểm trừ nhập số dương, hệ thống tự trừ vào tổng Quá trình).' : 'Nhập điểm Tập huấn 3 nội dung & Truyền thông đợt 1, đợt 2.', "<\/span>");
    tbl.innerHTML = "<thead class=\"bg-stone-100 text-stone-700 font-bold border-b border-stone-200 text-center\">\n      <tr><th class=\"py-2.5 px-3 text-left\">Ti\u1EC3u tr\u1EA1i<\/th>".concat(_cols.map(function (c) {
      return "<th class=\"py-2.5 px-2\">".concat(c.l, "<\/th>");
    }).join(''), "<th class=\"py-2.5 px-3\">T\u1ED5ng nh\xF3m<\/th><\/tr>\n    <\/thead><tbody class=\"divide-y divide-stone-100\">\n      ").concat(DB.camps.map(function (c) {
      var d = DB.diemToanDoan.find(function (x) {
        return x.MaTrai === c.MaTrai;
      }) || {};
      var sum = _cols.reduce(function (s, col) {
        return s + (col.k === 'QT_DiemTru' ? -Math.abs(Number(d[col.k]) || 0) : Number(d[col.k]) || 0);
      }, 0);
      return "<tr data-td-trai=\"".concat(c.MaTrai, "\" class=\"hover:bg-stone-50 text-center\">\n          <td class=\"py-2 px-3 text-left font-bold whitespace-nowrap\">").concat(esc(c.TenTrai), "<\/td>\n          ").concat(_cols.map(function (col) {
        return "<td class=\"py-1.5 px-1.5\"><input type=\"number\" step=\"0.5\" data-td-k=\"".concat(col.k, "\" value=\"").concat(Number(d[col.k]) || 0, "\" ").concat(canScore ? '' : 'disabled', " class=\"w-16 border border-stone-300 rounded-lg py-1 text-center font-bold\"><\/td>");
      }).join(''), "\n          <td class=\"py-2 px-3 font-extrabold text-red-700\">").concat(+sum.toFixed(1), "<\/td>\n        <\/tr>");
    }).join(''), "\n    <\/tbody>");
    return;
  }
  var mons = stab === 'monthi1' ? DB.cauHinhMonThi.slice(0, 8) : DB.cauHinhMonThi.slice(8);
  infoBar.innerHTML = "<span>Ch\u1ECDn c\u1EA5p gi\u1EA3i t\u1EEBng m\xF4n cho 15 Ti\u1EC3u tr\u1EA1i \u2014 \u0111i\u1EC3m t\xEDch l\u0169y t\u1EF1 \u0111\u1ED9ng quy \u0111\u1ED5i theo C\u1EA5u h\xECnh Thang \u0111i\u1EC3m Gi\u1EA3i.<\/span>";
  tbl.innerHTML = "<thead class=\"bg-stone-100 text-stone-700 font-bold border-b border-stone-200 text-center\">\n    <tr><th class=\"py-2.5 px-3 text-left\">Ti\u1EC3u tr\u1EA1i<\/th>".concat(mons.map(function (m) {
    return "<th class=\"py-2.5 px-1.5\">".concat(esc(m.TenMon), "<\/th>");
  }).join(''), "<th class=\"py-2.5 px-2\">\u0110i\u1EC3m nh\xF3m<\/th><\/tr>\n  <\/thead><tbody class=\"divide-y divide-stone-100\">\n    ").concat(DB.camps.map(function (c) {
    var d = DB.diemToanDoan.find(function (x) {
      return x.MaTrai === c.MaTrai;
    }) || {};
    var sum = 0;
    var cells = mons.map(function (m) {
      var cur = String(d[m.MaMon] || 'KHONG').toUpperCase();
      sum += getAwardPoint(m.MaMon, cur);
      var opts = [['KHONG', 'Không (0)'], ['THAM_GIA', "TG (+".concat(m.DiemThamGia, ")")], ['KK', "KK (+".concat(m.DiemKK, ")")], ['BA', "Ba (+".concat(m.DiemBa, ")")], ['NHI', "Nh\xEC (+".concat(m.DiemNhi, ")")], ['NHAT', "Nh\u1EA5t (+".concat(m.DiemNhat, ")")]].map(function (o) {
        return "<option value=\"".concat(o[0], "\" ").concat(cur === o[0] ? 'selected' : '', ">").concat(o[1], "<\/option>");
      }).join('');
      return "<td class=\"py-1.5 px-1\"><select data-td-k=\"".concat(m.MaMon, "\" ").concat(canScore ? '' : 'disabled', " class=\"border border-stone-300 rounded-lg px-1.5 py-1 text-[11px] font-semibold bg-white\">").concat(opts, "<\/select><\/td>");
    }).join('');
    return "<tr data-td-trai=\"".concat(c.MaTrai, "\" class=\"hover:bg-stone-50 text-center\">\n        <td class=\"py-2 px-3 text-left font-bold whitespace-nowrap\">").concat(esc(c.MaTrai), "<\/td>\n        ").concat(cells, "\n        <td class=\"py-2 px-2 font-extrabold text-red-700\">").concat(sum, "<\/td>\n      <\/tr>");
  }).join(''), "\n  <\/tbody>");
}
function fillQuickAwardScale() {
  if (!canEditTeamScoring()) return;
  var v = {
    DiemNhat: Number(document.getElementById('quickAward1').value) || 0,
    DiemNhi: Number(document.getElementById('quickAward2').value) || 0,
    DiemBa: Number(document.getElementById('quickAward3').value) || 0,
    DiemKK: Number(document.getElementById('quickAwardKK').value) || 0,
    DiemThamGia: Number(document.getElementById('quickAwardTG').value) || 0
  };
  document.querySelectorAll('#tblScoringMain tr[data-cfg-mon]').forEach(function (tr) {
    Object.keys(v).forEach(function (k) {
      var inp = tr.querySelector("input[data-cfg-k=\"".concat(k, "\"]"));
      if (inp) inp.value = v[k];
    });
  });
  showToast('Đã điền nhanh thang điểm cho 15 môn! Bấm "Lưu bảng điểm đang mở" để áp dụng.');
}
function saveCurrentScoringTab() {
  if (!canEditTeamScoring()) {
    showToast('Vai trò của bạn chưa được cấp quyền chấm điểm!', 'error');
    return;
  }
  var stab = APP.scoringSubTab;
  if (stab === 'cauhinh') {
    document.querySelectorAll('#tblScoringMain tr[data-cfg-mon]').forEach(function (tr) {
      var ma = tr.dataset.cfgMon;
      var m = DB.cauHinhMonThi.find(function (x) {
        return x.MaMon === ma;
      });
      if (m) {
        ['DiemNhat', 'DiemNhi', 'DiemBa', 'DiemKK', 'DiemThamGia'].forEach(function (k) {
          m[k] = Number(tr.querySelector("input[data-cfg-k=\"".concat(k, "\"]")).value) || 0;
        });
      }
    });
  } else if (stab === 'bgk100') {
    document.querySelectorAll('#tblScoringMain tr[data-bgk-trai]').forEach(function (tr) {
      var ma = tr.dataset.bgkTrai;
      var row = DB.diemThi.find(function (x) {
        return x.MaTrai === ma;
      });
      if (row) {
        tr.querySelectorAll('input[data-bgk-k]').forEach(function (inp) {
          row[inp.dataset.bgkK] = Number(inp.value) || 0;
        });
      }
    });
  } else {
    document.querySelectorAll('#tblScoringMain tr[data-td-trai]').forEach(function (tr) {
      var ma = tr.dataset.tdTrai;
      var row = DB.diemToanDoan.find(function (x) {
        return x.MaTrai === ma;
      });
      if (row) {
        tr.querySelectorAll('[data-td-k]').forEach(function (el) {
          row[el.dataset.tdK] = el.tagName === 'INPUT' ? Number(el.value) || 0 : el.value;
        });
      }
    });
  }
  persistDb();
  renderCurrentAndGlobal();
  showToast('Đã lưu bảng điểm & cập nhật Bảng xếp hạng Toàn đoàn!');
}
function autoConvertBgkToAwards() {
  if (!canEditTeamScoring()) return;
  saveCurrentScoringTab();
  BGK_16_COLS.forEach(function (col) {
    if (!col.monMap) return;
    var scored = DB.diemThi.map(function (r) {
      return {
        ma: r.MaTrai,
        val: Number(r[col.k]) || 0
      };
    }).sort(function (a, b) {
      return b.val - a.val;
    });
    scored.forEach(function (item, idx) {
      var td = DB.diemToanDoan.find(function (x) {
        return x.MaTrai === item.ma;
      });
      if (!td) return;
      if (item.val <= 0) td[col.monMap] = 'KHONG';else if (idx === 0) td[col.monMap] = 'NHAT';else if (idx === 1) td[col.monMap] = 'NHI';else if (idx === 2) td[col.monMap] = 'BA';else if (idx <= 4) td[col.monMap] = 'KK';else td[col.monMap] = 'THAM_GIA';
    });
  });
  persistDb();
  renderCurrentAndGlobal();
  showToast('Đã tự động quy đổi điểm BGK sang cấp Giải Nhất / Nhì / Ba / KK cho các môn tương ứng!');
}
function switchCampSpecsSub(sub) {
  var valid = ['shirt', 'draw', 'weigh'];
  APP.campSpecsSub = valid.includes(sub) ? sub : 'shirt';
  var s = APP.campSpecsSub;
  document.getElementById('subPaneShirt').classList.toggle('hidden', s !== 'shirt');
  document.getElementById('subPaneDraw').classList.toggle('hidden', s !== 'draw');
  document.getElementById('subPaneKcWeigh').classList.toggle('hidden', s !== 'weigh');
  document.getElementById('btnSubShirt').classList.toggle('active', s === 'shirt');
  document.getElementById('btnSubDraw').classList.toggle('active', s === 'draw');
  document.getElementById('btnKcTabWeigh').classList.toggle('active', s === 'weigh');
  if (s === 'shirt' || s === 'draw') renderShirtsAndDraw();else renderKeoCoModule();
  refreshIcons();
}
function renderCampSpecsModule() {
  switchCampSpecsSub(APP.campSpecsSub || 'shirt');
}
function switchShirtDrawSub(sub) {
  switchCampSpecsSub(sub);
}
function renderShirtsAndDraw() {
  var sizes = getShirtSizes();
  var canManage = !!(getUserPerms().manage_camps || getUserPerms().manage_users);
  document.getElementById('adminShirtSizeBar').classList.toggle('hidden', !canManage);
  document.getElementById('btnSaveColors').classList.toggle('hidden', !canManage);
  document.getElementById('shirtSizeChips').innerHTML = sizes.map(function (sz) {
    return "\n    <span class=\"inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-800 border border-red-200 text-xs font-bold\">\n      Size ".concat(esc(sz), "\n      <button type=\"button\" onclick=\"removeShirtSize('").concat(esc(sz), "')\" class=\"text-red-500 hover:text-red-800 font-black ml-0.5\">\xD7<\/button>\n    <\/span>\n  ");
  }).join('');
  var grand = {};
  sizes.forEach(function (s) {
    return grand[s] = 0;
  });
  var grandUnset = 0,
    grandTotal = 0;
  var rowsHtml = getVisibleCampsList().map(function (c) {
    var regs = DB.regs.filter(function (r) {
      return r.MaTrai === c.MaTrai;
    });
    var counts = {};
    sizes.forEach(function (s) {
      return counts[s] = 0;
    });
    var unset = 0;
    regs.forEach(function (r) {
      var s = String(r.SizeAo || '').toUpperCase();
      if (s && counts[s] !== undefined) {
        counts[s]++;
        grand[s]++;
      } else {
        unset++;
        grandUnset++;
      }
    });
    grandTotal += regs.length;
    var colorCtrl = canManage ? "<div class=\"flex items-center gap-1.5\">\n          <input type=\"color\" data-clr-hex=\"".concat(c.MaTrai, "\" value=\"").concat(esc(c.MaMauAo), "\" class=\"w-7 h-7 rounded border border-stone-300 p-0.5\">\n          <input type=\"text\" data-clr-name=\"").concat(c.MaTrai, "\" value=\"").concat(esc(c.MauAo), "\" class=\"w-24 border border-stone-300 rounded-lg px-2 py-1 text-xs font-semibold\">\n        <\/div>") : "<span class=\"inline-flex items-center gap-1 font-semibold\"><span class=\"w-3 h-3 rounded-full\" style=\"background:".concat(esc(c.MaMauAo), "\"><\/span>").concat(esc(c.MauAo), "<\/span>");
    return "<tr class=\"hover:bg-stone-50 text-center\">\n      <td class=\"py-2 px-3 text-left font-bold text-slate-800\">".concat(esc(c.TenTrai), "<\/td>\n      <td class=\"py-2 px-3 text-left\">").concat(colorCtrl, "<\/td>\n      ").concat(sizes.map(function (s) {
      return "<td class=\"py-2 px-2 ".concat(counts[s] > 0 ? 'font-extrabold text-blue-700' : 'text-stone-400', "\">").concat(counts[s], "<\/td>");
    }).join(''), "\n      <td class=\"py-2 px-2 text-stone-400\">").concat(unset, "<\/td>\n      <td class=\"py-2 px-3 font-black text-red-700 bg-amber-50/50\">").concat(regs.length, "<\/td>\n    <\/tr>");
  }).join('');
  document.getElementById('tblShirtMatrix').innerHTML = "\n    <thead class=\"bg-stone-100 text-stone-700 font-bold border-b border-stone-200 text-center\">\n      <tr>\n        <th class=\"py-2.5 px-3 text-left\">Ti\u1EC3u tr\u1EA1i<\/th>\n        <th class=\"py-2.5 px-3 text-left\">M\xE0u \xE1o Ti\u1EC3u tr\u1EA1i<\/th>\n        ".concat(sizes.map(function (s) {
    return "<th class=\"py-2.5 px-2\">".concat(esc(s), "<\/th>");
  }).join(''), "\n        <th class=\"py-2.5 px-2\">Ch\u01B0a ch\u1ECDn<\/th>\n        <th class=\"py-2.5 px-3 bg-amber-100/60\">T\u1ED5ng \xE1o<\/th>\n      <\/tr>\n    <\/thead>\n    <tbody class=\"divide-y divide-stone-100\">").concat(rowsHtml, "<\/tbody>\n    <tfoot class=\"bg-stone-100 font-extrabold text-center border-t border-stone-300\">\n      <tr>\n        <td colspan=\"2\" class=\"py-2.5 px-3 text-right\">T\u1ED4NG TO\xC0N H\u1ED8I TR\u1EA0I:<\/td>\n        ").concat(sizes.map(function (s) {
    return "<td class=\"py-2.5 px-2 text-red-700\">".concat(grand[s], "<\/td>");
  }).join(''), "\n        <td class=\"py-2.5 px-2\">").concat(grandUnset, "<\/td>\n        <td class=\"py-2.5 px-3 text-red-800 text-sm\">").concat(grandTotal, "<\/td>\n      <\/tr>\n    <\/tfoot>");
  var canDraw = !!(getUserPerms().manage_camps || getUserPerms().edit_schedule || getUserPerms().input_scores);
  document.getElementById('tbodyBocTham').innerHTML = DB.camps.map(function (c) {
    var b = DB.bocTham.find(function (x) {
      return x.MaTrai === c.MaTrai;
    }) || {};
    var inp = function inp(k) {
      var cls = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : '';
      return canDraw ? "<input type=\"text\" data-bt-trai=\"".concat(c.MaTrai, "\" data-bt-k=\"").concat(k, "\" value=\"").concat(esc(b[k] || ''), "\" class=\"w-full border border-stone-300 rounded-lg px-2 py-1 text-xs ").concat(cls, "\">") : "<span>".concat(esc(b[k] || '-'), "<\/span>");
    };
    return "<tr class=\"hover:bg-stone-50\">\n      <td class=\"py-2 px-3 font-bold text-red-800 whitespace-nowrap\">".concat(esc(c.TenTrai), "<\/td>\n      <td class=\"py-1.5 px-2 text-center\">").concat(inp('Dot1_KetQua', 'font-extrabold text-center text-red-700'), "<\/td>\n      <td class=\"py-1.5 px-2\">").concat(inp('Dot1_GhiChu'), "<\/td>\n      <td class=\"py-1.5 px-2 text-center\">").concat(inp('Dot2_KetQua', 'font-extrabold text-center text-blue-700'), "<\/td>\n      <td class=\"py-1.5 px-2\">").concat(inp('Dot2_GhiChu'), "<\/td>\n      <td class=\"py-1.5 px-2 text-center\">").concat(inp('Dot3_KetQua', 'font-extrabold text-center text-emerald-700'), "<\/td>\n      <td class=\"py-1.5 px-2\">").concat(inp('Dot3_GhiChu'), "<\/td>\n      <td class=\"py-2 px-2 text-center text-[11px] text-stone-400 whitespace-nowrap\">").concat(esc(b.CapNhatLuc || '-'), "<\/td>\n    <\/tr>");
  }).join('');
}
function addShirtSize() {
  var inp = document.getElementById('inpNewSizeCode');
  var code = String(inp.value || '').trim().toUpperCase();
  if (!code) return;
  var list = getShirtSizes();
  if (list.includes(code)) {
    showToast("Size ".concat(code, " \u0111\xE3 t\u1ED3n t\u1EA1i!"), 'error');
    return;
  }
  list.push(code);
  DB.config.DanhSachSizeAo = list.join(',');
  inp.value = '';
  persistDb();
  renderShirtsAndDraw();
  showToast("\u0110\xE3 th\xEAm Size ".concat(code, "!"));
}
function removeShirtSize(code) {
  var list = getShirtSizes();
  if (list.length <= 1) {
    showToast('Cần giữ lại ít nhất 1 size áo!', 'error');
    return;
  }
  DB.config.DanhSachSizeAo = list.filter(function (x) {
    return x !== code;
  }).join(',');
  persistDb();
  renderShirtsAndDraw();
  showToast("\u0110\xE3 x\xF3a Size ".concat(code, "."));
}
function saveShirtColors() {
  DB.camps.forEach(function (c) {
    var hex = document.querySelector("input[data-clr-hex=\"".concat(c.MaTrai, "\"]"));
    var nm = document.querySelector("input[data-clr-name=\"".concat(c.MaTrai, "\"]"));
    if (hex) c.MaMauAo = hex.value;
    if (nm) c.MauAo = nm.value.trim();
  });
  persistDb({
    saveCamps: true
  });
  renderCurrentAndGlobal();
  showToast('Đã lưu bảng màu áo cho 15 Tiểu trại!');
}
var DRAW_INTERVAL = null;
function animateLuckyDraw(round) {
  if (DRAW_INTERVAL) clearInterval(DRAW_INTERVAL);
  var ticks = 0;
  var generatePerm = function generatePerm() {
    var arr = Array.from({
      length: DB.camps.length
    }, function (_, i) {
      return i + 1;
    });
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  };
  DRAW_INTERVAL = setInterval(function () {
    ticks++;
    var perm = generatePerm();
    DB.camps.forEach(function (c, idx) {
      var inp = document.querySelector("input[data-bt-trai=\"".concat(c.MaTrai, "\"][data-bt-k=\"Dot").concat(round, "_KetQua\"]"));
      if (inp) inp.value = 'Số ' + String(perm[idx]).padStart(2, '0');
    });
    if (ticks >= 12) {
      clearInterval(DRAW_INTERVAL);
      DRAW_INTERVAL = null;
      saveBocThamTable();
      if (typeof confetti === 'function') confetti({
        particleCount: 80,
        spread: 70,
        origin: {
          y: 0.6
        }
      });
      showToast("Ho\xE0n t\u1EA5t quay s\u1ED1 ng\u1EABu nhi\xEAn \u0110\u1EE3t ".concat(round, " cho 15 Ti\u1EC3u tr\u1EA1i!"));
    }
  }, 75);
}
function saveBocThamTable() {
  var t = nowVNStr();
  DB.camps.forEach(function (c) {
    var row = DB.bocTham.find(function (x) {
      return x.MaTrai === c.MaTrai;
    });
    if (!row) {
      row = {
        MaTrai: c.MaTrai
      };
      DB.bocTham.push(row);
    }
    ['Dot1_KetQua', 'Dot1_GhiChu', 'Dot2_KetQua', 'Dot2_GhiChu', 'Dot3_KetQua', 'Dot3_GhiChu'].forEach(function (k) {
      var el = document.querySelector("input[data-bt-trai=\"".concat(c.MaTrai, "\"][data-bt-k=\"").concat(k, "\"]"));
      if (el) row[k] = el.value.trim();
    });
    row.CapNhatLuc = t;
  });
  persistDb();
  renderShirtsAndDraw();
  showToast('Đã lưu kết quả bốc thăm 3 đợt!');
}
function switchKeoCoSub(sub) {
  switchCampSpecsSub('weigh');
}
function renderKeoCoModule() {
  var maxKg = Number(DB.config.KeoCo_MaxKg) || 600;
  var maxCT = Number(DB.config.KeoCo_SoChinhThuc) || 8;
  var maxDB = Number(DB.config.KeoCo_SoDuBi) || 4;
  var allowRules = canSaveKeoCoRulesPerm();
  var allowRoster = canManageKeoCoRoster();
  var allowWeights = canSaveKeoCoWeights();
  var ruleInputsEl = document.getElementById('keoCoRuleInputs');
  if (ruleInputsEl) ruleInputsEl.classList.toggle('hidden', !allowRules);
  var btnSaveKgEl = document.getElementById('btnSaveKcWeights');
  if (btnSaveKgEl) btnSaveKgEl.classList.toggle('hidden', !allowWeights);
  var rosterHintEl = document.getElementById('badgeKcRosterOnlyHint');
  if (rosterHintEl) rosterHintEl.classList.toggle('hidden', !(allowRoster && !allowWeights));
  var formAddBoxEl = document.getElementById('formAddKcBox');
  if (formAddBoxEl) formAddBoxEl.classList.toggle('hidden', !allowRoster);
  document.getElementById('lblKcRuleSummary').innerText = "".concat(maxCT, " V\u0110V ch\xEDnh th\u1EE9c \u2022 T\u1ED5ng c\xE2n t\u1ED1i \u0111a ").concat(maxKg, " kg (D\u1EF1 b\u1ECB t\u1ED1i \u0111a ").concat(maxDB, ")");
  document.getElementById('inpKcMaxKg').value = maxKg;
  document.getElementById('inpKcMaxCT').value = maxCT;
  document.getElementById('inpKcMaxDB').value = maxDB;
  var sel = document.getElementById('selKcCamp');
  var visibleCamps = getVisibleCampsList();
  var fallbackMa = visibleCamps.length ? visibleCamps[0].MaTrai : 'TT01';
  var curCamp = sel.value && visibleCamps.some(function (c) {
    return c.MaTrai === sel.value;
  }) ? sel.value : fallbackMa;
  sel.innerHTML = visibleCamps.map(function (c) {
    return "<option value=\"".concat(c.MaTrai, "\" ").concat(c.MaTrai === curCamp ? 'selected' : '', ">").concat(esc(c.TenTrai), "<\/option>");
  }).join('');
  var selectedMa = sel.value || fallbackMa;
  var canRosterThisCamp = allowRoster && canUserViewCamp(selectedMa);
  if (formAddBoxEl) formAddBoxEl.classList.toggle('hidden', !canRosterThisCamp);
  document.getElementById('tbodyKeoCoSummary').innerHTML = visibleCamps.map(function (c) {
    var ct = DB.keoCo.filter(function (k) {
      return k.MaTrai === c.MaTrai && k.VaiTroVDV === 'Chính thức';
    });
    var totalKg = +ct.reduce(function (s, k) {
      return s + (Number(k.CanNangKg) || 0);
    }, 0).toFixed(1);
    var badge = '<span class="px-2 py-0.5 rounded-full bg-stone-100 text-stone-500 font-semibold">Chưa lập<\/span>';
    if (ct.length > 0) {
      if (totalKg > maxKg) badge = "<span class=\"px-2 py-0.5 rounded-full bg-red-100 text-red-800 font-extrabold\">V\u01B0\u1EE3t +".concat((totalKg - maxKg).toFixed(1), "kg<\/span>");else if (ct.length < maxCT) badge = "<span class=\"px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold\">Thi\u1EBFu (".concat(ct.length, "/").concat(maxCT, ")<\/span>");else badge = "<span class=\"px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold\">\u0110\u1EA1t chu\u1EA9n<\/span>";
    }
    return "<tr onclick=\"document.getElementById('selKcCamp').value='".concat(c.MaTrai, "'; renderKeoCoModule();\" class=\"cursor-pointer hover:bg-amber-50/50 ").concat(c.MaTrai === selectedMa ? 'bg-red-50/60 font-bold' : '', "\">\n      <td class=\"py-2 px-2 text-left font-bold text-slate-800\">").concat(esc(c.MaTrai), "<\/td>\n      <td class=\"py-2 px-2\">").concat(ct.length, "/").concat(maxCT, "<\/td>\n      <td class=\"py-2 px-2 font-extrabold ").concat(totalKg > maxKg ? 'text-red-700' : 'text-blue-700', "\">").concat(totalKg, " kg<\/td>\n      <td class=\"py-2 px-2\">").concat(badge, "<\/td>\n    <\/tr>");
  }).join('');
  var campRegs = DB.regs.filter(function (r) {
    return r.MaTrai === selectedMa;
  });
  document.getElementById('selKcQuickStudent').innerHTML = "<option value=\"\">-- Ch\u1ECDn t\u1EEB DS ".concat(selectedMa, " (").concat(campRegs.length, ") --<\/option>") + campRegs.map(function (r) {
    return "<option value=\"".concat(esc(r.MSSV), "|").concat(esc(r.HoTen), "|").concat(esc(r.GioiTinh), "\">").concat(esc(r.HoTen), " (").concat(esc(r.GioiTinh), ")<\/option>");
  }).join('');
  var team = DB.keoCo.filter(function (k) {
    return k.MaTrai === selectedMa;
  });
  document.getElementById('tbodyKeoCoMembers').innerHTML = team.length ? team.map(function (m, idx) {
    var kgCell = allowWeights
      ? "<input type=\"number\" step=\"0.1\" min=\"0\" data-kc-id=\"".concat(m.ID, "\" data-kc-role=\"").concat(m.VaiTroVDV, "\" oninput=\"updateLiveKcSum()\" value=\"").concat(m.CanNangKg !== '' ? m.CanNangKg : '', "\" placeholder=\"kg\" class=\"w-20 border border-stone-300 rounded-lg py-1 text-center font-extrabold\">")
      : "<input type=\"number\" data-kc-id=\"".concat(m.ID, "\" data-kc-role=\"").concat(m.VaiTroVDV, "\" value=\"").concat(m.CanNangKg !== '' ? m.CanNangKg : '', "\" disabled readonly placeholder=\"Ch\u01B0a c\xE2n\" title=\"Ch\u1EC9 BTC / BGK m\u1EDBi \u0111\u01B0\u1EE3c nh\u1EADp v\xE0 l\u01B0u s\u1ED1 kg\" class=\"w-20 border border-stone-200 rounded-lg py-1 text-center font-bold bg-stone-100 text-stone-500 cursor-not-allowed\">");
    var noteCell = allowWeights
      ? "<input type=\"text\" data-kc-note=\"".concat(m.ID, "\" value=\"").concat(esc(m.GhiChu || ''), "\" placeholder=\"Ghi ch\xFA...\" class=\"w-full border border-stone-200 rounded-lg px-2 py-1 text-xs\">")
      : "<span class=\"text-xs text-stone-500\">".concat(esc(m.GhiChu || '-'), "<\/span>");
    var delCell = canRosterThisCamp
      ? "<button type=\"button\" onclick=\"removeKeoCoAthlete('".concat(m.ID, "')\" class=\"text-red-600 hover:text-red-800 font-bold\">X\xF3a<\/button>")
      : "<span class=\"text-stone-300\">-<\/span>";
    return "\n    <tr class=\"hover:bg-stone-50\">\n      <td class=\"py-2 px-2.5 text-center\">".concat(idx + 1, "<\/td>\n      <td class=\"py-2 px-2.5\"><span class=\"px-2 py-0.5 rounded text-[10px] font-bold ").concat(m.VaiTroVDV === 'Chính thức' ? 'bg-red-100 text-red-800' : 'bg-stone-200 text-stone-700', "\">").concat(esc(m.VaiTroVDV), "<\/span><\/td>\n      <td class=\"py-2 px-2.5 font-semibold\">").concat(esc(m.HoTen), " <span class=\"text-stone-400 font-normal\">(").concat(esc(m.MSSV), ")<\/span><\/td>\n      <td class=\"py-2 px-2.5 text-center\">").concat(esc(m.GioiTinh), "<\/td>\n      <td class=\"py-1.5 px-2.5 text-center\">\n        ").concat(kgCell, "\n      <\/td>\n      <td class=\"py-1.5 px-2.5\">\n        ").concat(noteCell, "\n      <\/td>\n      <td class=\"py-2 px-2.5 text-center\">\n        ").concat(delCell, "\n      <\/td>\n    <\/tr>\n  ");
  }).join('') : "<tr><td colspan=\"7\" class=\"py-6 text-center text-stone-400\">Ch\u01B0a c\xF3 v\u1EADn \u0111\u1ED9ng vi\xEAn trong \u0111\u1ED9i K\xE9o co ".concat(esc(selectedMa), ".<\/td><\/tr>");
  updateLiveKcSum();
}
function updateLiveKcSum() {
  var maxKg = Number(DB.config.KeoCo_MaxKg) || 600;
  var sum = 0;
  document.querySelectorAll('#tbodyKeoCoMembers input[data-kc-id]').forEach(function (inp) {
    if (inp.dataset.kcRole === 'Chính thức') sum += Number(inp.value) || 0;
  });
  sum = +sum.toFixed(1);
  var badge = document.getElementById('badgeKcLiveKg');
  var over = sum > maxKg;
  badge.className = 'px-3 py-1 rounded-full text-xs font-extrabold ' + (over ? 'bg-red-600 text-white' : 'bg-emerald-100 text-emerald-800');
  badge.innerText = "Ch\xEDnh th\u1EE9c: ".concat(sum, " / ").concat(maxKg, " kg") + (over ? " (V\u01AF\u1EE2T +".concat((sum - maxKg).toFixed(1), "kg!)") : '');
}
function pickKcStudent(val) {
  if (!val) return;
  var _val$split = val.split('|'),
    _val$split2 = _slicedToArray(_val$split, 3),
    mssv = _val$split2[0],
    name = _val$split2[1],
    gt = _val$split2[2];
  document.getElementById('inpKcMSSV').value = mssv || '';
  document.getElementById('inpKcName').value = name || '';
  document.getElementById('inpKcGender').value = gt === 'Nữ' ? 'Nữ' : 'Nam';
}
function saveKeoCoRules() {
  if (!canSaveKeoCoRulesPerm()) {
    showToast('Chỉ Quản trị viên (Admin) mới có quyền lưu luật Kéo co!', 'error');
    return;
  }
  DB.config.KeoCo_MaxKg = String(Math.max(100, Number(document.getElementById('inpKcMaxKg').value) || 600));
  DB.config.KeoCo_SoChinhThuc = String(Math.max(1, Number(document.getElementById('inpKcMaxCT').value) || 8));
  DB.config.KeoCo_SoDuBi = String(Math.max(0, Number(document.getElementById('inpKcMaxDB').value) || 4));
  persistDb();
  renderKeoCoModule();
  showToast('Đã lưu quy định hạng cân & số VĐV Kéo co!');
}
function addKeoCoAthlete() {
  if (!canManageKeoCoRoster()) {
    showToast('Tài khoản của bạn không có quyền lập danh sách Kéo co!', 'error');
    return;
  }
  var maTrai = document.getElementById('selKcCamp').value;
  if (!canUserViewCamp(maTrai)) {
    showToast('Bạn chỉ được lập danh sách Kéo co cho Tiểu trại của mình!', 'error');
    return;
  }
  var role = document.getElementById('inpKcRole').value;
  var mssv = document.getElementById('inpKcMSSV').value.trim();
  var name = document.getElementById('inpKcName').value.trim();
  var gt = document.getElementById('inpKcGender').value;
  if (!name) {
    showToast('Vui lòng nhập họ tên vận động viên!', 'error');
    return;
  }
  var maxCT = Number(DB.config.KeoCo_SoChinhThuc) || 8;
  var maxDB = Number(DB.config.KeoCo_SoDuBi) || 4;
  var curCT = DB.keoCo.filter(function (k) {
    return k.MaTrai === maTrai && k.VaiTroVDV === 'Chính thức';
  }).length;
  var curDB = DB.keoCo.filter(function (k) {
    return k.MaTrai === maTrai && k.VaiTroVDV === 'Dự bị';
  }).length;
  if (role === 'Chính thức' && curCT >= maxCT) {
    showToast("".concat(maTrai, " \u0111\xE3 \u0111\u1EE7 ").concat(maxCT, " V\u0110V ch\xEDnh th\u1EE9c! H\xE3y chuy\u1EC3n sang D\u1EF1 b\u1ECB."), 'error');
    return;
  }
  if (role === 'Dự bị' && curDB >= maxDB) {
    showToast("".concat(maTrai, " \u0111\xE3 \u0111\u1EE7 t\u1ED1i \u0111a ").concat(maxDB, " V\u0110V d\u1EF1 b\u1ECB!"), 'error');
    return;
  }
  DB.keoCo.push({
    ID: 'KC' + Date.now(),
    MaTrai: maTrai,
    VaiTroVDV: role,
    MSSV: mssv,
    HoTen: name,
    GioiTinh: gt,
    CanNangKg: '',
    TrangThaiCan: 'Chưa cân',
    NguoiCan: '',
    ThoiGianCan: '',
    GhiChu: ''
  });
  document.getElementById('inpKcMSSV').value = '';
  document.getElementById('inpKcName').value = '';
  persistDb();
  renderKeoCoModule();
  showToast("\u0110\xE3 th\xEAm V\u0110V ".concat(name, " v\xE0o \u0111\u1ED9i ").concat(maTrai, "!"));
}
function removeKeoCoAthlete(id) {
  if (!canManageKeoCoRoster()) {
    showToast('Tài khoản của bạn không có quyền chỉnh sửa danh sách Kéo co!', 'error');
    return;
  }
  var target = DB.keoCo.find(function (x) {
    return x.ID === id;
  });
  if (target && !canUserViewCamp(target.MaTrai)) {
    showToast('Bạn chỉ được chỉnh sửa danh sách Kéo co của Tiểu trại mình!', 'error');
    return;
  }
  DB.keoCo = DB.keoCo.filter(function (x) {
    return x.ID !== id;
  });
  persistDb();
  renderKeoCoModule();
  showToast('Đã xóa VĐV khỏi danh sách.');
}
function saveKeoCoWeightsBatch() {
  if (!canSaveKeoCoWeights()) {
    showToast('Trại trưởng và Trại phó chỉ được lập danh sách Kéo co, không có quyền lưu số kg!', 'error');
    return;
  }
  var t = nowVNStr();
  document.querySelectorAll('#tbodyKeoCoMembers input[data-kc-id]').forEach(function (inp) {
    var id = inp.dataset.kcId;
    var rec = DB.keoCo.find(function (x) {
      return x.ID === id;
    });
    var noteEl = document.querySelector("input[data-kc-note=\"".concat(id, "\"]"));
    if (rec) {
      rec.CanNangKg = inp.value === '' ? '' : Number(inp.value);
      rec.TrangThaiCan = Number(rec.CanNangKg) > 0 ? 'Đã cân' : 'Chưa cân';
      rec.ThoiGianCan = t;
      rec.NguoiCan = APP.user ? APP.user.fullName : 'BTC';
      if (noteEl) rec.GhiChu = noteEl.value.trim();
    }
  });
  persistDb();
  renderCurrentAndGlobal();
  showToast('Đã lưu kết quả cân ký đội Kéo co!');
}
var DEFAULT_ATTENDANCE_MENUS = [{
  id: 'BTC1',
  cat: 'hd_btc',
  subCat: 'btc',
  name: 'Họp Ban Tổ chức phiên 1 – Phân công nhiệm vụ Tiểu ban',
  time: 'Trước 10/12/2026'
}, {
  id: 'BTC2',
  cat: 'hd_btc',
  subCat: 'btc',
  name: 'Họp Ban Tổ chức phiên 2 – Rà soát tiến độ & hậu cần',
  time: 'Trước 28/12/2026'
}, {
  id: 'BTC3',
  cat: 'hd_btc',
  subCat: 'btc',
  name: 'Tổng duyệt sân khấu & Họp điều phối BTC trước Khai mạc',
  time: '17g30 • 30/12/2026'
}, {
  id: 'HT1',
  cat: 'hd_trai',
  subCat: 'hop_trai',
  name: 'Họp tiểu trại lần 1 – Triển khai kế hoạch & bầu BĐH',
  time: 'Trước 10/12/2026'
}, {
  id: 'HT2',
  cat: 'hd_trai',
  subCat: 'hop_trai',
  name: 'Họp tiểu trại lần 2 – Chốt thiết kế cổng trại & hậu cần',
  time: 'Trước 28/12/2026'
}, {
  id: 'LT_DV',
  cat: 'hd_trai',
  subCat: 'luyen_tap',
  name: 'Luyện tập Nhảy dân vũ & Điệu nhảy Việt Nam',
  time: '19g30 • Sân KTX'
}, {
  id: 'LT_SM',
  cat: 'hd_trai',
  subCat: 'luyen_tap',
  name: 'Luyện tập Đồng diễn Semaphore',
  time: '19g30 • Sân KTX'
}, {
  id: 'LT_TP',
  cat: 'hd_trai',
  subCat: 'luyen_tap',
  name: 'Luyện tập Trang phục dân tộc & Hóa trang',
  time: '20g00 • Sân KTX'
}, {
  id: 'S1',
  cat: 'hd_trai',
  subCat: 'ngay_hoi',
  name: 'Nhập trại & Dựng trại',
  time: '19g00 • 30/12/2026'
}, {
  id: 'S2',
  cat: 'hd_trai',
  subCat: 'ngay_hoi',
  name: 'Tập trung & Khai mạc',
  time: '07g00 • 31/12/2026'
}, {
  id: 'S_TCL',
  cat: 'hd_trai',
  subCat: 'ngay_hoi',
  name: 'Điểm danh trước Trò chơi lớn 7 trạm',
  time: '13g45 • 31/12/2026'
}, {
  id: 'S3',
  cat: 'hd_trai',
  subCat: 'ngay_hoi',
  name: 'Lửa trại & Đón năm mới 2027',
  time: '22g30 • 31/12/2026'
}];
var ATT_CATEGORY_LABELS = {
  hd_btc: 'I. Hoạt động của Ban Tổ chức',
  hd_trai: 'II. Hoạt động của Trại'
};
var ATT_SUBCAT_LABELS = {
  hop_trai: 'Họp trại',
  luyen_tap: 'Luyện tập',
  ngay_hoi: 'Ngày hội trại',
  btc: 'Ban Tổ chức'
};
var LEGACY_CAMP_SESSION_SUBCAT_MAP = {
  HT1: 'hop_trai',
  HT2: 'hop_trai',
  LT_DV: 'luyen_tap',
  LT_SM: 'luyen_tap',
  LT_TP: 'luyen_tap',
  S1: 'ngay_hoi',
  S2: 'ngay_hoi',
  S_TCL: 'ngay_hoi',
  S3: 'ngay_hoi'
};
function normalizeAttSessionItem(s) {
  if (!s) return null;
  var id = String(s.id || '').trim();
  var rawCat = String(s.cat || '').trim();
  if (LEGACY_CAMP_SESSION_SUBCAT_MAP[id]) {
    var defItem = DEFAULT_ATTENDANCE_MENUS.find(function (d) {
      return d.id === id;
    });
    return {
      id: id,
      cat: 'hd_trai',
      subCat: s.subCat || LEGACY_CAMP_SESSION_SUBCAT_MAP[id],
      name: String(s.name || (defItem ? defItem.name : id)),
      time: String(s.time !== undefined ? s.time : defItem ? defItem.time : '')
    };
  }
  if (rawCat === 'hop_trai' || rawCat === 'luyen_tap' || rawCat === 'theo_trai') {
    var mappedSub = rawCat === 'theo_trai' ? 'ngay_hoi' : rawCat;
    return {
      id: id || 'S_' + Date.now(),
      cat: 'hd_trai',
      subCat: s.subCat || mappedSub,
      name: String(s.name || ''),
      time: String(s.time || '')
    };
  }
  var finalCat = rawCat === 'hd_btc' ? 'hd_btc' : 'hd_trai';
  return {
    id: id || 'S_' + Date.now(),
    cat: finalCat,
    subCat: finalCat === 'hd_btc' ? 'btc' : s.subCat || 'ngay_hoi',
    name: String(s.name || ''),
    time: String(s.time || '')
  };
}
function normalizeAttCategory(rawCat) {
  return String(rawCat || '').trim() === 'hd_btc' ? 'hd_btc' : 'hd_trai';
}
function canUserMarkAttendanceInCategory(catKey, userOverride) {
  var u = userOverride || APP.user;
  if (!u || isCamperRoleUser(u)) return false;
  var normCat = normalizeAttCategory(catKey);
  if (normCat === 'hd_btc') {
    return u.role === 'admin' || u.role === 'thuong_truc_btc' || u.role === 'thanh_vien_btc';
  }
  return u.role === 'admin' || u.role === 'thuong_truc_btc' || u.role === 'thanh_vien_btc' || u.role === 'trai_truong';
}
function canManageAttendanceMenusForCat(catKey, userOverride) {
  return canUserMarkAttendanceInCategory(catKey, userOverride);
}
function getAttendanceSessions() {
  try {
    var raw = DB && DB.config ? DB.config.DanhSachDotDiemDanh : '';
    if (raw) {
      var parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (Array.isArray(parsed) && parsed.length > 0) {
        var list = parsed.map(normalizeAttSessionItem).filter(Boolean);
        if (!list.some(function (x) {
          return x.cat === 'hd_btc';
        })) {
          var btcDefs = DEFAULT_ATTENDANCE_MENUS.filter(function (d) {
            return d.cat === 'hd_btc';
          }).map(function (x) {
            return Object.assign({}, x);
          });
          return btcDefs.concat(list);
        }
        return list;
      }
    }
  } catch (e) {}
  return DEFAULT_ATTENDANCE_MENUS.map(function (x) {
    return Object.assign({}, x);
  });
}
function saveAttendanceSessions(list) {
  var normalized = (list || []).map(normalizeAttSessionItem).filter(Boolean);
  DB.config.DanhSachDotDiemDanh = JSON.stringify(normalized);
  var attBadge = document.getElementById('navBadgeCheckinCount');
  if (attBadge) attBadge.innerText = normalized.length + ' đợt';
  persistDb();
}
function getBtcAttendanceRoster() {
  var seen = {};
  var list = [];
  var addPerson = function addPerson(codeKey, displayCode, fullName, roleLabel, unitCode, phoneOrRoom) {
    var cleanKey = String(codeKey || fullName || '').trim().toLowerCase();
    if (!cleanKey || seen[cleanKey]) return;
    seen[cleanKey] = true;
    list.push({
      keyId: cleanKey,
      MaTrai: unitCode || 'BTC',
      Code: displayCode || '-',
      HoTen: fullName || displayCode,
      SubInfo: [roleLabel, phoneOrRoom].filter(Boolean).join(' • ')
    });
  };
  (DB.users || []).forEach(function (u) {
    if (!u || u.Role === 'trai_sinh') return;
    var sv = findStudentInMasterByMssvOrRaw(u.Username) || findStudentInMasterByMssvOrRaw(u.FullName) || {};
    addPerson(u.Username || u.Email || u.FullName, sv.MSSV || u.Username, u.FullName || sv.HoTen || u.Username, getRoleTitle(u.Role), u.MaTrai && u.MaTrai !== 'ALL' ? u.MaTrai : 'BTC', sv.SDT || u.Email || '');
  });
  (DB.camps || []).forEach(function (c) {
    [{
      v: c.BTCPhuTrach1,
      r: 'TV BTC'
    }, {
      v: c.BTCPhuTrach2,
      r: 'TV BTC'
    }, {
      v: c.BTCPhuTrach3,
      r: 'TV BTC'
    }, {
      v: c.TraiTruong,
      r: 'Trại trưởng',
      ph: getCampLeaderPhone(c)
    }].forEach(function (slot) {
      var raw = String(slot.v || '').trim();
      if (!raw || raw === '-') return;
      var sv = findStudentInMasterByMssvOrRaw(raw) || {};
      var cleanName = raw.replace(/\([^)]*\)/g, '').trim();
      addPerson(sv.MSSV || cleanName, sv.MSSV || c.MaTrai, sv.HoTen || cleanName, slot.r, c.MaTrai, slot.ph || sv.SDT || '');
    });
  });
  return list;
}
function switchAttendanceCategory(cat) {
  APP.activeAttCat = normalizeAttCategory(cat || 'hd_trai');
  APP.checkinSub = 'attendance';
  if (!APP.activeAttSubFilter) APP.activeAttSubFilter = 'all';
  var subAtt = document.getElementById('subPaneAttendance');
  if (subAtt) subAtt.classList.remove('hidden');
  var sessions = getAttendanceSessions().filter(function (s) {
    return s.cat === APP.activeAttCat;
  });
  if (sessions.length > 0 && !sessions.some(function (s) {
    return s.id === APP.activeAttSession;
  })) {
    APP.activeAttSession = sessions[0].id;
  }
  renderCheckinModule();
}
function setAttendanceSubFilter(subKey) {
  APP.activeAttSubFilter = subKey || 'all';
  var allCampSess = getAttendanceSessions().filter(function (s) {
    return s.cat === 'hd_trai';
  });
  var matching = APP.activeAttSubFilter === 'all' ? allCampSess : allCampSess.filter(function (s) {
    return (s.subCat || 'ngay_hoi') === APP.activeAttSubFilter;
  });
  if (matching.length > 0 && !matching.some(function (s) {
    return s.id === APP.activeAttSession;
  })) {
    APP.activeAttSession = matching[0].id;
  }
  renderCheckinModule();
}
function switchCheckinSub() {
  switchAttendanceCategory(APP.activeAttCat || 'hd_trai');
}
function selectAttendanceSession(sessId) {
  var all = getAttendanceSessions();
  var found = all.find(function (s) {
    return s.id === sessId;
  });
  if (found && found.cat) {
    APP.activeAttCat = normalizeAttCategory(found.cat);
    if (APP.activeAttCat === 'hd_trai' && APP.activeAttSubFilter && APP.activeAttSubFilter !== 'all' && found.subCat !== APP.activeAttSubFilter) {
      APP.activeAttSubFilter = 'all';
    }
  }
  APP.activeAttSession = sessId;
  APP.checkinSub = 'attendance';
  var subAtt = document.getElementById('subPaneAttendance');
  if (subAtt) subAtt.classList.remove('hidden');
  renderCheckinModule();
}
function pickAttCampCard(maTrai) {
  var sel = document.getElementById('selAttCamp');
  if (sel && !sel.disabled) {
    sel.value = maTrai;
    renderCheckinModule();
  }
}
function renderCheckinModule() {
  var allSessions = getAttendanceSessions();
  if (!APP.activeAttCat || APP.activeAttCat !== 'hd_btc' && APP.activeAttCat !== 'hd_trai') {
    APP.activeAttCat = 'hd_trai';
  }
  if (!APP.activeAttSubFilter) APP.activeAttSubFilter = 'all';
  APP.checkinSub = 'attendance';
  var btcSessions = allSessions.filter(function (s) {
    return s.cat === 'hd_btc';
  });
  var campSessionsAll = allSessions.filter(function (s) {
    return s.cat === 'hd_trai';
  });
  var cntBtcEl = document.getElementById('cntAttCat_hd_btc');
  var cntTraiEl = document.getElementById('cntAttCat_hd_trai');
  if (cntBtcEl) cntBtcEl.innerText = btcSessions.length;
  if (cntTraiEl) cntTraiEl.innerText = campSessionsAll.length;
  var btnBtc = document.getElementById('btnAttCat_hd_btc');
  var btnTrai = document.getElementById('btnAttCat_hd_trai');
  if (btnBtc) btnBtc.classList.toggle('active', APP.activeAttCat === 'hd_btc');
  if (btnTrai) btnTrai.classList.toggle('active', APP.activeAttCat === 'hd_trai');
  var subAttPane = document.getElementById('subPaneAttendance');
  if (subAttPane) subAttPane.classList.remove('hidden');
  var subLbl = document.getElementById('lblAttModuleSubtitle');
  var btnCreate = document.getElementById('btnCreateAttMenu');
  var btnCreateLbl = document.getElementById('lblBtnCreateAttMenu');
  var subCatWrap = document.getElementById('attSubCatFilterWrap');
  var menuHost = document.getElementById('attendanceMenuTabs');
  var permNoticeEl = document.getElementById('lblAttPermNotice');
  var isBtcMode = APP.activeAttCat === 'hd_btc';
  var canMarkCurrentCat = canUserMarkAttendanceInCategory(APP.activeAttCat);
  var canManageMenus = canManageAttendanceMenusForCat(APP.activeAttCat);
  if (subLbl) {
    subLbl.innerHTML = isBtcMode ? 'Hoạt động của Ban Tổ chức: <b>Admin, Thường trực BTC &amp; TV BTC<\/b> được điểm danh, thêm mới, sửa, xóa; <b>Trại trưởng &amp; Trại phó<\/b> chỉ xem (không được thêm mới, sửa, xóa).' : 'Hoạt động của Trại: <b>Admin, Thường trực BTC, TV BTC phụ trách trại &amp; Trại trưởng<\/b> được xem, thêm mới, sửa, xóa; <b>Trại phó<\/b> chỉ xem.';
  }
  if (btnCreateLbl) {
    btnCreateLbl.innerText = isBtcMode ? '+ Thêm hoạt động BTC' : '+ Thêm hoạt động Trại';
  }
  if (btnCreate) {
    btnCreate.classList.toggle('hidden', !canManageMenus);
  }
  if (permNoticeEl) {
    if (!canMarkCurrentCat) {
      var roleTitle = APP.user ? APP.user.roleName || getRoleTitle(APP.user.role) : 'Tài khoản hiện tại';
      permNoticeEl.innerHTML = isBtcMode ? "\uD83D\uDD12 <b>Ch\u1EBF \u0111\u1ED9 Ch\u1EC9 xem (".concat(esc(roleTitle), "):<\/b> B\u1EA1n \u0111\u01B0\u1EE3c xem k\u1EBFt qu\u1EA3 \u0111i\u1EC3m danh c\u1EE7a Ban T\u1ED5 ch\u1EE9c nh\u01B0ng <b>kh\xF4ng \u0111\u01B0\u1EE3c \u0111i\u1EC3m danh, th\xEAm m\u1EDBi, s\u1EEDa ho\u1EB7c x\xF3a<\/b>.") : "\uD83D\uDD12 <b>Ch\u1EBF \u0111\u1ED9 Ch\u1EC9 xem (".concat(esc(roleTitle), "):<\/b> T\xE0i kho\u1EA3n c\u1EE7a b\u1EA1n ch\u1EC9 xem b\u1EA3ng \u0111i\u1EC3m danh Ho\u1EA1t \u0111\u1ED9ng c\u1EE7a Tr\u1EA1i.");
      permNoticeEl.classList.remove('hidden');
    } else {
      permNoticeEl.classList.add('hidden');
    }
  }
  if (subCatWrap) {
    if (isBtcMode) {
      subCatWrap.classList.add('hidden');
    } else {
      subCatWrap.classList.remove('hidden');
      var subCounts = {
        all: campSessionsAll.length,
        hop_trai: campSessionsAll.filter(function (s) {
          return (s.subCat || 'ngay_hoi') === 'hop_trai';
        }).length,
        luyen_tap: campSessionsAll.filter(function (s) {
          return (s.subCat || 'ngay_hoi') === 'luyen_tap';
        }).length,
        ngay_hoi: campSessionsAll.filter(function (s) {
          return (s.subCat || 'ngay_hoi') === 'ngay_hoi';
        }).length
      };
      var pills = [['all', "T\u1EA5t c\u1EA3 (".concat(subCounts.all, ")")], ['hop_trai', "H\u1ECDp tr\u1EA1i (".concat(subCounts.hop_trai, ")")], ['luyen_tap', "Luy\u1EC7n t\u1EADp (".concat(subCounts.luyen_tap, ")")], ['ngay_hoi', "Ng\xE0y h\u1ED9i tr\u1EA1i (".concat(subCounts.ngay_hoi, ")")]];
      subCatWrap.innerHTML = pills.map(function (p) {
        var act = APP.activeAttSubFilter === p[0];
        return "<button type=\"button\" onclick=\"setAttendanceSubFilter('".concat(p[0], "')\" class=\"px-2.5 py-1 rounded-lg transition ").concat(act ? 'bg-white text-red-800 shadow-xs font-extrabold' : 'text-stone-600 hover:text-red-700', "\">").concat(p[1], "<\/button>");
      }).join('');
    }
  }
  var catSessions = isBtcMode ? btcSessions : APP.activeAttSubFilter === 'all' ? campSessionsAll : campSessionsAll.filter(function (s) {
    return (s.subCat || 'ngay_hoi') === APP.activeAttSubFilter;
  });
  if (!catSessions.length) {
    catSessions = isBtcMode ? btcSessions : campSessionsAll;
  }
  if (!APP.activeAttSession || !catSessions.some(function (s) {
    return s.id === APP.activeAttSession;
  })) {
    APP.activeAttSession = catSessions[0] ? catSessions[0].id : allSessions[0] ? allSessions[0].id : 'HT1';
  }
  var sess = APP.activeAttSession;
  var selCamp = document.getElementById('selAttCamp');
  var prevCamp = selCamp.value;
  var campCardsSec = document.getElementById('attCampCardsSection');
  if (isBtcMode) {
    if (campCardsSec) campCardsSec.classList.add('hidden');
    selCamp.innerHTML = "<option value=\"\">T\u1EA5t c\u1EA3 Ban T\u1ED5 ch\u1EE9c &amp; \u0110i\u1EC1u h\xE0nh<\/option><option value=\"BTC\" ".concat(prevCamp === 'BTC' ? 'selected' : '', ">Kh\u1ED1i BTC Chung<\/option>") + DB.camps.map(function (c) {
      return "<option value=\"".concat(c.MaTrai, "\" ").concat(c.MaTrai === prevCamp ? 'selected' : '', ">Ph\u1EE5 tr\xE1ch / B\u0110H ").concat(esc(c.TenTrai), "<\/option>");
    }).join('');
  } else {
    if (campCardsSec) campCardsSec.classList.remove('hidden');
    var allowedAttCamps = getAllowedCampsForUser();
    if (Array.isArray(allowedAttCamps)) {
      var visAtt = getVisibleCampsList();
      if (visAtt.length <= 1) {
        var onlyC = visAtt[0];
        selCamp.innerHTML = onlyC ? "<option value=\"".concat(esc(onlyC.MaTrai), "\">").concat(esc(onlyC.TenTrai), " (Ti\u1EC3u tr\u1EA1i ph\u1EE5 tr\xE1ch)<\/option>") : "<option value=\"__NONE__\">Ch\u01B0a g\xE1n Ti\u1EC3u tr\u1EA1i ph\u1EE5 tr\xE1ch<\/option>";
        selCamp.value = onlyC ? onlyC.MaTrai : '__NONE__';
      } else {
        selCamp.innerHTML = "<option value=\"\">C\xE1c ti\u1EC3u tr\u1EA1i ph\u1EE5 tr\xE1ch (".concat(visAtt.length, ")<\/option>") + visAtt.map(function (c) {
          return "<option value=\"".concat(c.MaTrai, "\" ").concat(c.MaTrai === prevCamp ? 'selected' : '', ">").concat(esc(c.TenTrai), "<\/option>");
        }).join('');
      }
    } else {
      selCamp.innerHTML = "<option value=\"\">T\u1EA5t c\u1EA3 15 Ti\u1EC3u tr\u1EA1i (Xem to\xE0n \u0111o\xE0n)<\/option>" + DB.camps.map(function (c) {
        return "<option value=\"".concat(c.MaTrai, "\" ").concat(c.MaTrai === prevCamp ? 'selected' : '', ">").concat(esc(c.TenTrai), " (TT: ").concat(esc(c.TraiTruong || '-'), ")<\/option>");
      }).join('');
    }
  }
  var campFlt = selCamp.value;
  var selSess = document.getElementById('selAttSession');
  if (selSess) {
    selSess.innerHTML = catSessions.map(function (s, idx) {
      return "<option value=\"".concat(esc(s.id), "\" ").concat(s.id === sess ? 'selected' : '', ">").concat(idx + 1, ". ").concat(esc(s.name)).concat(s.time ? ' (' + esc(s.time) + ')' : '', "<\/option>");
    }).join('');
  }
  var btnEdit = document.getElementById('btnEditAttMenu');
  var btnDel = document.getElementById('btnDeleteAttMenu');
  var btnMarkAll = document.getElementById('btnMarkAllPresent');
  var btnClearAll = document.getElementById('btnClearAttFiltered');
  var currentCatPoolCount = isBtcMode ? btcSessions.length : campSessionsAll.length;
  if (btnEdit) btnEdit.classList.toggle('hidden', !canManageMenus);
  if (btnDel) btnDel.classList.toggle('hidden', !(canManageMenus && currentCatPoolCount > 1));
  if (btnMarkAll) btnMarkAll.classList.toggle('hidden', !canMarkCurrentCat);
  if (btnClearAll) btnClearAll.classList.toggle('hidden', !canMarkCurrentCat);
  var baseRoster = [];
  if (isBtcMode) {
    var btcAll = getBtcAttendanceRoster();
    baseRoster = btcAll.filter(function (item) {
      return !campFlt || item.MaTrai === campFlt;
    });
    document.getElementById('thAttUnitCol').innerText = 'Đơn vị / Trại';
    document.getElementById('thAttCodeCol').innerText = 'Mã / Tài khoản';
    document.getElementById('thAttNameCol').innerText = 'Họ và tên Thành viên BTC / BĐH';
    document.getElementById('thAttSubCol').innerText = 'Chức vụ / Liên hệ';
  } else {
    baseRoster = DB.regs.filter(function (r) {
      return canUserViewCamp(r.MaTrai) && (!campFlt || r.MaTrai === campFlt);
    }).map(function (r) {
      var svFull = findStudentInMasterByMssvOrRaw(r.MSSV) || {};
      return {
        keyId: r.Email || r.MSSV,
        MaTrai: r.MaTrai,
        Code: r.MSSV,
        HoTen: r.HoTen,
        SubInfo: [r.PhongO, r.SDT || svFull.SDT].filter(Boolean).join(' • ')
      };
    });
    document.getElementById('thAttUnitCol').innerText = 'Tiểu trại';
    document.getElementById('thAttCodeCol').innerText = 'MSSV';
    document.getElementById('thAttNameCol').innerText = 'Họ và tên Trại sinh';
    document.getElementById('thAttSubCol').innerText = 'Phòng / SĐT';
  }
  if (menuHost) {
    menuHost.innerHTML = catSessions.map(function (s, idx) {
      var cntPresent = baseRoster.filter(function (p) {
        return DB.attendance[s.id + '_' + p.keyId] === 'present';
      }).length;
      var isAct = s.id === sess;
      var subLabel = ATT_SUBCAT_LABELS[s.subCat] || (isBtcMode ? 'Ban Tổ chức' : 'Hoạt động trại');
      var metaText = [subLabel, s.time].filter(Boolean).join(' • ');
      return "<button type=\"button\" onclick=\"selectAttendanceSession('".concat(esc(s.id), "')\" class=\"p-3 rounded-2xl border text-xs text-left transition flex items-center justify-between gap-2 ").concat(isAct ? 'bg-red-700 text-white border-red-700 shadow-sm font-extrabold' : 'bg-stone-50/80 hover:bg-red-50 text-slate-800 border-stone-200 font-bold', "\">\n        <div class=\"min-w-0\">\n          <div class=\"line-clamp-1\">").concat(idx + 1, ". ").concat(esc(s.name), "<\/div>\n          <div class=\"text-[11px] mt-0.5 truncate ").concat(isAct ? 'text-amber-200 font-semibold' : 'text-stone-500 font-normal', "\">").concat(esc(metaText), "<\/div>\n        <\/div>\n        <span class=\"shrink-0 px-2 py-0.5 rounded-full text-[11px] font-black ").concat(isAct ? 'bg-amber-400 text-red-950' : 'bg-white border border-stone-200 text-emerald-700', "\">").concat(cntPresent, "/").concat(baseRoster.length, "<\/span>\n      <\/button>");
    }).join('');
  }
  if (!isBtcMode) {
    var visibleCamps = getVisibleCampsList();
    var cardsGrid = document.getElementById('attCampCardsGrid');
    if (cardsGrid) {
      cardsGrid.className = visibleCamps.length <= 1 ? 'grid grid-cols-1 gap-2 text-xs' : visibleCamps.length <= 4 ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs' : 'grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs';
      cardsGrid.innerHTML = visibleCamps.map(function (c) {
        var cRegs = DB.regs.filter(function (r) {
          return r.MaTrai === c.MaTrai;
        });
        var cPres = cRegs.filter(function (r) {
          return DB.attendance[sess + '_' + (r.Email || r.MSSV)] === 'present';
        }).length;
        var lockInfo = DB.attendance['LOCK_' + sess + '_' + c.MaTrai] || '';
        var isSelected = campFlt === c.MaTrai;
        return "<button type=\"button\" onclick=\"pickAttCampCard('".concat(c.MaTrai, "')\" class=\"p-2.5 rounded-xl border text-left transition ").concat(isSelected ? 'bg-red-50 border-red-600 ring-2 ring-red-200' : 'bg-white hover:bg-stone-50 border-stone-200', "\">\n          <div class=\"flex items-center justify-between gap-1\">\n            <span class=\"font-extrabold text-red-800\">").concat(esc(c.MaTrai), "<\/span>\n            <span class=\"px-1.5 py-0.5 rounded-full text-[10px] font-bold ").concat(cPres === cRegs.length && cRegs.length > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-100 text-stone-700', "\">").concat(cPres, "/").concat(cRegs.length, "<\/span>\n          <\/div>\n          <div class=\"text-[10px] text-stone-600 truncate mt-0.5\" title=\"Tr\u1EA1i tr\u01B0\u1EDFng: ").concat(esc(c.TraiTruong || '-'), "\">TT: ").concat(esc(c.TraiTruong || '-'), "<\/div>\n          <div class=\"text-[10px] mt-1 font-bold ").concat(lockInfo ? 'text-emerald-700' : 'text-amber-700', "\">").concat(lockInfo ? '✓ Đã chốt ĐD' : '• Đang điểm danh', "<\/div>\n        <\/button>");
      }).join('');
    }
  }
  var signLbl = document.getElementById('lblLeaderSignStatus');
  var btnConfirm = document.getElementById('btnConfirmCampAtt');
  if (!isBtcMode && campFlt && campFlt !== '__NONE__') {
    var lockStr = DB.attendance['LOCK_' + sess + '_' + campFlt] || '';
    var campObj = DB.camps.find(function (c) {
      return c.MaTrai === campFlt;
    });
    if (signLbl) {
      signLbl.innerHTML = lockStr ? "<span class=\"px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold\">\u2713 ".concat(esc(campFlt), " \u0111\xE3 ch\u1ED1t \u0111i\u1EC3m danh (").concat(esc(lockStr), ")<\/span>") : "<span class=\"px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-semibold\">".concat(esc(campObj ? campObj.TenTrai : campFlt), ": Ch\u01B0a ch\u1ED1t bi\xEAn b\u1EA3n \u0111i\u1EC3m danh<\/span>");
    }
    if (btnConfirm) btnConfirm.classList.toggle('hidden', !canMarkCurrentCat);
  } else {
    if (signLbl) signLbl.innerHTML = "<span class=\"text-stone-500\">Ch\u1ECDn 1 Ti\u1EC3u tr\u1EA1i c\u1EE5 th\u1EC3 \u1EDF tr\xEAn \u0111\u1EC3 ch\u1ED1t bi\xEAn b\u1EA3n \u0111i\u1EC3m danh<\/span>";
    if (btnConfirm) btnConfirm.classList.add('hidden');
  }
  var q = String(document.getElementById('inpAttSearch').value || '').trim().toLowerCase();
  var qMssv = normMssvClient(q);
  var filtered = baseRoster.filter(function (p) {
    if (q) {
      var hay = "".concat(p.MaTrai, " ").concat(p.Code, " ").concat(normMssvClient(p.Code), " ").concat(p.HoTen, " ").concat(p.SubInfo).toLowerCase();
      if (!hay.includes(q) && !(qMssv && hay.includes(qMssv.toLowerCase()))) return false;
    }
    return true;
  });
  var presentCnt = 0,
    excusedCnt = 0,
    absentCnt = 0;
  document.getElementById('tbodyAttendance').innerHTML = filtered.map(function (p, i) {
    var key = sess + '_' + p.keyId;
    var noteKey = 'NOTE_' + sess + '_' + p.keyId;
    var st = DB.attendance[key] || 'none';
    var noteVal = DB.attendance[noteKey] || '';
    if (st === 'present') presentCnt++;else if (st === 'excused') excusedCnt++;else if (st === 'absent') absentCnt++;
    var btn = function btn(val, label, activeCls) {
      return canMarkCurrentCat ? "<button type=\"button\" onclick=\"setAttendanceStatus('".concat(esc(p.keyId), "', '").concat(val, "')\" class=\"px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ").concat(st === val ? activeCls : 'bg-white text-stone-500 border-stone-200 hover:bg-stone-50', "\">").concat(label, "<\/button>") : "<span class=\"inline-block px-2.5 py-1 rounded-lg text-[11px] font-bold border ".concat(st === val ? activeCls : 'bg-stone-50 text-stone-300 border-stone-200', "\">").concat(label, "<\/span>");
    };
    return "<tr class=\"hover:bg-stone-50\">\n      <td data-label=\"STT\" class=\"py-2 px-3\">".concat(i + 1, "<\/td>\n      <td data-label=\"Đơn vị / Trại\" class=\"py-2 px-3 font-bold text-red-700\">").concat(esc(p.MaTrai), "<\/td>\n      <td data-label=\"Mã số\" class=\"py-2 px-3 font-semibold\">").concat(esc(p.Code), "<\/td>\n      <td data-label=\"Họ và tên\" class=\"py-2 px-3 font-bold text-slate-800\">").concat(esc(p.HoTen), "<\/td>\n      <td data-label=\"Phòng / SĐT\" class=\"py-2 px-3 whitespace-nowrap text-stone-600\">").concat(esc(p.SubInfo), "<\/td>\n      <td data-label=\"Điểm danh\" class=\"py-2 px-3 text-center space-x-1 whitespace-nowrap mob-att-actions\">\n        ").concat(btn('present', '✓ Có mặt', 'bg-emerald-600 text-white border-emerald-600'), "\n        ").concat(btn('excused', 'Có phép', 'bg-amber-500 text-white border-amber-500'), "\n        ").concat(btn('absent', 'Vắng KP', 'bg-red-600 text-white border-red-600'), "\n      <\/td>\n      <td data-label=\"Ghi chú\" class=\"py-1.5 px-3 mob-full-row\">\n        <input type=\"text\" value=\"").concat(esc(noteVal), "\" ").concat(canMarkCurrentCat ? "onchange=\"saveAttendanceNote('".concat(esc(p.keyId), "', this.value)\"") : 'disabled', " placeholder=\"").concat(canMarkCurrentCat ? 'Ghi chú lý do...' : '-', "\" class=\"w-full sm:min-w-[130px] border border-stone-200 rounded-lg px-2.5 py-1.5 sm:py-1 text-xs focus:border-red-500 focus:outline-none ").concat(canMarkCurrentCat ? '' : 'bg-stone-50 text-stone-400', "\">\n      <\/td>\n    <\/tr>");
  }).join('') || "<tr><td colspan=\"7\" class=\"py-6 text-center text-stone-400\">Ch\u01B0a c\xF3 d\u1EEF li\u1EC7u nh\xE2n s\u1EF1 / tr\u1EA1i sinh trong b\u1ED9 l\u1ECDc n\xE0y.<\/td><\/tr>";
  document.getElementById('lblAttSummary').innerText = "C\xF3 m\u1EB7t: ".concat(presentCnt, "/").concat(filtered.length, " \u2022 C\xF3 ph\xE9p: ").concat(excusedCnt, " \u2022 V\u1EAFng KP: ").concat(absentCnt);
}
function getCurrentActiveSessionCategory() {
  var all = getAttendanceSessions();
  var cur = all.find(function (s) {
    return s.id === APP.activeAttSession;
  });
  return normalizeAttCategory(cur ? cur.cat : APP.activeAttCat);
}
function saveAttendanceNote(personKey, noteText) {
  if (!canUserMarkAttendanceInCategory(getCurrentActiveSessionCategory())) {
    showToast('Tài khoản của bạn chỉ có quyền xem mục điểm danh này!', 'error');
    return;
  }
  var sess = APP.activeAttSession || 'HT1';
  var k = 'NOTE_' + sess + '_' + personKey;
  var v = String(noteText || '').trim();
  if (v) DB.attendance[k] = v;else {
    delete DB.attendance[k];
    recordDeletedAttendanceKey(k);
  }
  persistDb();
}
function confirmCampLeaderAttendance() {
  if (!canUserMarkAttendanceInCategory(getCurrentActiveSessionCategory())) {
    showToast('Tài khoản của bạn không có quyền chốt biên bản mục này!', 'error');
    return;
  }
  var sess = APP.activeAttSession || 'HT1';
  var vis = getVisibleCampsList();
  var campFlt = (document.getElementById('selAttCamp') || {}).value || (vis.length === 1 ? vis[0].MaTrai : '');
  if (!campFlt || campFlt === '__NONE__') {
    showToast('Vui lòng chọn 1 Tiểu trại cụ thể để chốt biên bản điểm danh!', 'error');
    return;
  }
  var actor = APP.user ? APP.user.fullName : 'Trại trưởng';
  DB.attendance['LOCK_' + sess + '_' + campFlt] = "".concat(actor, " l\xFAc ").concat(nowVNStr());
  persistDb();
  renderCheckinModule();
  showToast("\u0110\xE3 ch\u1ED1t bi\xEAn b\u1EA3n \u0111i\u1EC3m danh c\u1EE7a ".concat(campFlt, "!"));
}
function fillAttMenuPreset(catKey, subCatKey, nameStr, timeStr) {
  var c = document.getElementById('inpNewAttCat');
  var sc = document.getElementById('inpNewAttSubCat');
  var n = document.getElementById('inpNewAttName');
  var t = document.getElementById('inpNewAttTime');
  if (c && catKey && !c.disabled) c.value = catKey;
  if (sc && subCatKey) sc.value = subCatKey;
  if (n) n.value = nameStr;
  if (t) t.value = timeStr;
  var scWrap = document.getElementById('wrapNewAttSubCat');
  if (scWrap && c) scWrap.classList.toggle('hidden', c.value === 'hd_btc');
}
function onChangeNewAttCatModal(val) {
  var scWrap = document.getElementById('wrapNewAttSubCat');
  if (scWrap) scWrap.classList.toggle('hidden', val === 'hd_btc');
}
function openCreateAttendanceMenuModal() {
  var activeCat = normalizeAttCategory(APP.activeAttCat || 'hd_trai');
  if (!canManageAttendanceMenusForCat(activeCat)) {
    showToast('Bạn không có quyền thêm mới hoạt động ở mục này!', 'error');
    return;
  }
  var canCreateBtc = canManageAttendanceMenusForCat('hd_btc');
  var curCat = canCreateBtc ? activeCat : 'hd_trai';
  var curSub = APP.activeAttSubFilter && APP.activeAttSubFilter !== 'all' ? APP.activeAttSubFilter : 'hop_trai';
  openModal(curCat === 'hd_btc' ? 'Thêm Hoạt động Ban Tổ chức' : 'Thêm Hoạt động của Trại', "<div class=\"space-y-3 text-xs\">\n      <div>\n        <label class=\"block font-bold text-slate-800 mb-1\">1. Ph\xE2n h\u1EC7 \u0111i\u1EC3m danh<\/label>\n        <select id=\"inpNewAttCat\" onchange=\"onChangeNewAttCatModal(this.value)\" ".concat(canCreateBtc ? '' : 'disabled', " class=\"w-full border border-stone-300 rounded-xl px-3.5 py-2 font-bold text-red-800 bg-red-50/40\">\n          ").concat(canCreateBtc ? "<option value=\"hd_btc\" ".concat(curCat === 'hd_btc' ? 'selected' : '', ">I. Ho\u1EA1t \u0111\u1ED9ng c\u1EE7a Ban T\u1ED5 ch\u1EE9c<\/option>") : '', "\n          <option value=\"hd_trai\" ").concat(curCat === 'hd_trai' ? 'selected' : '', ">II. Ho\u1EA1t \u0111\u1ED9ng c\u1EE7a Tr\u1EA1i<\/option>\n        <\/select>\n      <\/div>\n      <div id=\"wrapNewAttSubCat\" class=\"").concat(curCat === 'hd_btc' ? 'hidden' : '', "\">\n        <label class=\"block font-bold text-slate-800 mb-1\">2. Nh\xF3m ho\u1EA1t \u0111\u1ED9ng c\u1EE7a Tr\u1EA1i<\/label>\n        <select id=\"inpNewAttSubCat\" class=\"w-full border border-stone-300 rounded-xl px-3.5 py-2 font-semibold bg-white\">\n          <option value=\"hop_trai\" ").concat(curSub === 'hop_trai' ? 'selected' : '', ">H\u1ECDp tr\u1EA1i<\/option>\n          <option value=\"luyen_tap\" ").concat(curSub === 'luyen_tap' ? 'selected' : '', ">Luy\u1EC7n t\u1EADp<\/option>\n          <option value=\"ngay_hoi\" ").concat(curSub === 'ngay_hoi' ? 'selected' : '', ">Ng\xE0y h\u1ED9i tr\u1EA1i<\/option>\n        <\/select>\n      <\/div>\n      <div>\n        <label class=\"block font-bold text-slate-800 mb-1\">T\xEAn ho\u1EA1t \u0111\u1ED9ng \u0111i\u1EC3m danh m\u1EDBi<\/label>\n        <input type=\"text\" id=\"inpNewAttName\" placeholder=\"VD: H\u1ECDp ti\u1EC3u tr\u1EA1i l\u1EA7n 3 / T\u1EADp v\u0103n ngh\u1EC7...\" class=\"w-full border-2 border-red-300 rounded-xl px-3.5 py-2 font-bold text-slate-900 focus:border-red-600 focus:outline-none\">\n      <\/div>\n      <div>\n        <label class=\"block font-bold text-slate-800 mb-1\">Th\u1EDDi gian / \u0110\u1ECBa \u0111i\u1EC3m<\/label>\n        <input type=\"text\" id=\"inpNewAttTime\" placeholder=\"VD: 19g30 \u2022 28/12/2026 t\u1EA1i S\xE2n KTX\" class=\"w-full border border-stone-300 rounded-xl px-3.5 py-2\">\n      <\/div>\n      <div class=\"pt-1\">\n        <div class=\"text-[11px] font-bold text-stone-500 mb-1.5\">M\u1EABu g\u1EE3i \xFD t\u1EA1o nhanh:<\/div>\n        <div class=\"flex flex-wrap gap-1.5\">\n          ").concat(canCreateBtc ? "<button type=\"button\" onclick=\"fillAttMenuPreset('hd_btc', 'btc', 'H\u1ECDp Ban T\u1ED5 ch\u1EE9c \u0111i\u1EC1u ph\u1ED1i \u0111\u1ED9t xu\u1EA5t', '19g30 \u2022 Ph\xF2ng h\u1ECDp KTX')\" class=\"px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 font-semibold\">H\u1ECDp BTC<\/button>" : '', "\n          <button type=\"button\" onclick=\"fillAttMenuPreset('hd_trai', 'hop_trai', 'H\u1ECDp ti\u1EC3u tr\u1EA1i ph\xE2n c\xF4ng d\u1EF1ng c\u1ED5ng &amp; ch\u1EE3 qu\xEA', '19g30 \u2022 Khu v\u1EF1c Ti\u1EC3u tr\u1EA1i')\" class=\"px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-semibold\">H\u1ECDp tr\u1EA1i<\/button>\n          <button type=\"button\" onclick=\"fillAttMenuPreset('hd_trai', 'luyen_tap', 'Luy\u1EC7n t\u1EADp t\u1ED5ng duy\u1EC7t v\u0103n ngh\u1EC7 ti\u1EC3u tr\u1EA1i', '19g30 \u2022 S\xE2n KTX')\" class=\"px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 font-semibold\">Luy\u1EC7n t\u1EADp<\/button>\n          <button type=\"button\" onclick=\"fillAttMenuPreset('hd_trai', 'ngay_hoi', '\u0110i\u1EC3m danh D\u1ECDn tr\u1EA1i &amp; V\u1EC7 sinh khu v\u1EF1c Tr\u1EA1i', '01g00 \u2022 01/01/2027')\" class=\"px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 font-semibold\">Ng\xE0y h\u1ED9i tr\u1EA1i<\/button>\n        <\/div>\n      <\/div>\n    <\/div>"), "<button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-bold\">H\u1EE7y<\/button>\n     <button type=\"button\" onclick=\"saveNewAttendanceMenuModal()\" class=\"px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold\">+ Th\xEAm ho\u1EA1t \u0111\u1ED9ng<\/button>", 'max-w-lg');
  setTimeout(function () {
    var el = document.getElementById('inpNewAttName');
    if (el) el.focus();
  }, 60);
}
function saveNewAttendanceMenuModal() {
  var canCreateBtc = canManageAttendanceMenusForCat('hd_btc');
  var rawCat = String((document.getElementById('inpNewAttCat') || {}).value || 'hd_trai');
  var cat = !canCreateBtc && rawCat === 'hd_btc' ? 'hd_trai' : normalizeAttCategory(rawCat);
  if (!canManageAttendanceMenusForCat(cat)) {
    showToast('Bạn không có quyền thêm mới hoạt động ở mục này!', 'error');
    return;
  }
  var subCat = cat === 'hd_btc' ? 'btc' : String((document.getElementById('inpNewAttSubCat') || {}).value || 'ngay_hoi');
  var name = String((document.getElementById('inpNewAttName') || {}).value || '').trim();
  var time = String((document.getElementById('inpNewAttTime') || {}).value || '').trim();
  if (!name) {
    showToast('Vui lòng nhập tên hoạt động điểm danh mới!', 'error');
    return;
  }
  var sessions = getAttendanceSessions();
  var newId = 'S_' + Date.now();
  sessions.push({
    id: newId,
    cat: cat,
    subCat: subCat,
    name: name,
    time: time
  });
  APP.activeAttCat = cat;
  if (cat === 'hd_trai') APP.activeAttSubFilter = 'all';
  APP.activeAttSession = newId;
  APP.checkinSub = 'attendance';
  saveAttendanceSessions(sessions);
  closeModal();
  renderCheckinModule();
  showToast("\u0110\xE3 th\xEAm ho\u1EA1t \u0111\u1ED9ng m\u1EDBi v\xE0o \"".concat(ATT_CATEGORY_LABELS[cat], "\": ").concat(name, "!"));
}
function openEditAttendanceMenuModal() {
  var sessions = getAttendanceSessions();
  var cur = sessions.find(function (s) {
    return s.id === APP.activeAttSession;
  });
  if (!cur) return;
  if (!canManageAttendanceMenusForCat(cur.cat)) {
    showToast('Bạn không có quyền chỉnh sửa hoạt động ở mục này!', 'error');
    return;
  }
  var canEditBtc = canManageAttendanceMenusForCat('hd_btc');
  openModal('Chỉnh sửa Hoạt động Điểm danh', "<div class=\"space-y-3 text-xs\">\n      <div>\n        <label class=\"block font-bold text-slate-800 mb-1\">1. Ph\xE2n h\u1EC7 \u0111i\u1EC3m danh<\/label>\n        <select id=\"inpEditAttCat\" onchange=\"document.getElementById('wrapEditAttSubCat').classList.toggle('hidden', this.value === 'hd_btc')\" ".concat(canEditBtc ? '' : 'disabled', " class=\"w-full border border-stone-300 rounded-xl px-3.5 py-2 font-bold text-red-800 bg-red-50/40\">\n          ").concat(canEditBtc ? "<option value=\"hd_btc\" ".concat(cur.cat === 'hd_btc' ? 'selected' : '', ">I. Ho\u1EA1t \u0111\u1ED9ng c\u1EE7a Ban T\u1ED5 ch\u1EE9c<\/option>") : '', "\n          <option value=\"hd_trai\" ").concat(cur.cat === 'hd_trai' ? 'selected' : '', ">II. Ho\u1EA1t \u0111\u1ED9ng c\u1EE7a Tr\u1EA1i<\/option>\n        <\/select>\n      <\/div>\n      <div id=\"wrapEditAttSubCat\" class=\"").concat(cur.cat === 'hd_btc' ? 'hidden' : '', "\">\n        <label class=\"block font-bold text-slate-800 mb-1\">2. Nh\xF3m ho\u1EA1t \u0111\u1ED9ng c\u1EE7a Tr\u1EA1i<\/label>\n        <select id=\"inpEditAttSubCat\" class=\"w-full border border-stone-300 rounded-xl px-3.5 py-2 font-semibold bg-white\">\n          <option value=\"hop_trai\" ").concat(cur.subCat === 'hop_trai' ? 'selected' : '', ">H\u1ECDp tr\u1EA1i<\/option>\n          <option value=\"luyen_tap\" ").concat(cur.subCat === 'luyen_tap' ? 'selected' : '', ">Luy\u1EC7n t\u1EADp<\/option>\n          <option value=\"ngay_hoi\" ").concat(!cur.subCat || cur.subCat === 'ngay_hoi' ? 'selected' : '', ">Ng\xE0y h\u1ED9i tr\u1EA1i<\/option>\n        <\/select>\n      <\/div>\n      <div>\n        <label class=\"block font-bold text-slate-800 mb-1\">T\xEAn ho\u1EA1t \u0111\u1ED9ng<\/label>\n        <input type=\"text\" id=\"inpEditAttName\" value=\"").concat(esc(cur.name), "\" class=\"w-full border border-stone-300 rounded-xl px-3.5 py-2 font-bold\">\n      <\/div>\n      <div>\n        <label class=\"block font-bold text-slate-800 mb-1\">Th\u1EDDi gian / \u0110\u1ECBa \u0111i\u1EC3m<\/label>\n        <input type=\"text\" id=\"inpEditAttTime\" value=\"").concat(esc(cur.time || ''), "\" class=\"w-full border border-stone-300 rounded-xl px-3.5 py-2\">\n      <\/div>\n    <\/div>"), "<button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-bold\">H\u1EE7y<\/button>\n     <button type=\"button\" onclick=\"saveEditedAttendanceMenu('".concat(esc(cur.id), "')\" class=\"px-4 py-2 rounded-xl bg-red-700 text-white text-xs font-extrabold\">L\u01B0u thay \u0111\u1ED5i<\/button>"), 'max-w-lg');
}
function saveEditedAttendanceMenu(sessId) {
  var sessions = getAttendanceSessions();
  var cur = sessions.find(function (s) {
    return s.id === sessId;
  });
  if (!cur || !canManageAttendanceMenusForCat(cur.cat)) return;
  var name = String((document.getElementById('inpEditAttName') || {}).value || '').trim();
  if (!name) {
    showToast('Tên hoạt động không được để trống!', 'error');
    return;
  }
  var canEditBtc = canManageAttendanceMenusForCat('hd_btc');
  var rawCat = String((document.getElementById('inpEditAttCat') || {}).value || cur.cat);
  cur.cat = !canEditBtc && rawCat === 'hd_btc' ? 'hd_trai' : normalizeAttCategory(rawCat);
  cur.subCat = cur.cat === 'hd_btc' ? 'btc' : String((document.getElementById('inpEditAttSubCat') || {}).value || cur.subCat || 'ngay_hoi');
  cur.name = name;
  cur.time = String((document.getElementById('inpEditAttTime') || {}).value || '').trim();
  APP.activeAttCat = cur.cat;
  saveAttendanceSessions(sessions);
  closeModal();
  renderCheckinModule();
  showToast('Đã cập nhật hoạt động điểm danh!');
}
function deleteCurrentAttendanceMenu() {
  var sessions = getAttendanceSessions();
  var cur = sessions.find(function (s) {
    return s.id === APP.activeAttSession;
  });
  if (!cur) return;
  if (!canManageAttendanceMenusForCat(cur.cat)) {
    showToast('Bạn không có quyền xóa hoạt động ở mục này!', 'error');
    return;
  }
  var sameCatList = sessions.filter(function (s) {
    return s.cat === cur.cat;
  });
  if (sameCatList.length <= 1) {
    showToast('Cần giữ lại ít nhất 01 hoạt động trong phân hệ này!', 'error');
    return;
  }
  askActionConfirm('Xóa hoạt động điểm danh', "B\u1EA1n ch\u1EAFc ch\u1EAFn mu\u1ED1n x\xF3a ho\u1EA1t \u0111\u1ED9ng <b>\"".concat(esc(cur.name), "\"<\/b>?"), 'Đồng ý xóa', function () {
    var nextList = sessions.filter(function (s) {
      return s.id !== cur.id;
    });
    var nextSame = nextList.filter(function (s) {
      return s.cat === cur.cat;
    });
    APP.activeAttSession = (nextSame[0] || nextList[0]).id;
    saveAttendanceSessions(nextList);
    renderCheckinModule();
    showToast("\u0110\xE3 x\xF3a ho\u1EA1t \u0111\u1ED9ng \"".concat(cur.name, "\"."));
  });
}
function exportAttendanceExcel() {
  var sessions = getAttendanceSessions();
  var statusLabel = function statusLabel(st) {
    return st === 'present' ? 'Có mặt' : st === 'excused' ? 'Có phép' : st === 'absent' ? 'Vắng KP' : 'Chưa ĐD';
  };
  var vis = getVisibleCampsList();
  var campFlt = (document.getElementById('selAttCamp') || {}).value || (vis.length === 1 ? vis[0].MaTrai : '');
  var btcRoster = getBtcAttendanceRoster();
  var btcSess = sessions.filter(function (s) {
    return s.cat === 'hd_btc';
  });
  var btcRows = btcRoster.map(function (p, i) {
    var obj = {
      'STT': i + 1,
      'Đơn vị': p.MaTrai,
      'Mã / Tài khoản': p.Code,
      'Họ và tên': p.HoTen,
      'Chức vụ': p.SubInfo
    };
    var pres = 0;
    btcSess.forEach(function (s, idx) {
      var st = DB.attendance[s.id + '_' + p.keyId] || 'none';
      var nt = DB.attendance['NOTE_' + s.id + '_' + p.keyId] || '';
      if (st === 'present') pres++;
      obj["".concat(idx + 1, ". ").concat(s.name)] = statusLabel(st) + (nt ? " (".concat(nt, ")") : '');
    });
    obj['Tổng Có mặt'] = "".concat(pres, "/").concat(btcSess.length);
    return obj;
  });
  var campList = DB.regs.filter(function (r) {
    return canUserViewCamp(r.MaTrai) && (!campFlt || campFlt === 'BTC' || r.MaTrai === campFlt);
  });
  var campSess = sessions.filter(function (s) {
    return s.cat === 'hd_trai';
  });
  var campRows = campList.map(function (r, i) {
    var pKey = r.Email || r.MSSV;
    var obj = {
      'STT': i + 1,
      'Tiểu trại': r.MaTrai,
      'MSSV': r.MSSV,
      'Họ và tên': r.HoTen,
      'Giới tính': r.GioiTinh,
      'Phòng KTX': r.PhongO
    };
    var pres = 0;
    campSess.forEach(function (s, idx) {
      var st = DB.attendance[s.id + '_' + pKey] || 'none';
      var nt = DB.attendance['NOTE_' + s.id + '_' + pKey] || '';
      if (st === 'present') pres++;
      obj["".concat(idx + 1, ". ").concat(s.name)] = statusLabel(st) + (nt ? " (".concat(nt, ")") : '');
    });
    obj['Tổng Có mặt'] = "".concat(pres, "/").concat(campSess.length);
    return obj;
  });
  var sheets = [{
    name: 'I_HoatDong_BanToChuc',
    rows: btcRows.length ? btcRows : [{
      'Thông báo': 'Chưa có danh sách BTC'
    }]
  }, {
    name: 'II_HoatDong_CuaTrai',
    rows: campRows.length ? campRows : [{
      'Thông báo': 'Chưa có dữ liệu trại sinh'
    }]
  }];
  downloadExcelWorkbook(sheets, "DiemDanh_".concat(campFlt || 'ToanHoiTrai', "_TraiXuan2027.xlsx"));
}
function setAttendanceStatus(personKey, val) {
  if (!canUserMarkAttendanceInCategory(getCurrentActiveSessionCategory())) {
    showToast('Tài khoản của bạn chỉ xem mục điểm danh này, không được chỉnh sửa!', 'error');
    return;
  }
  var sess = APP.activeAttSession || (document.getElementById('selAttSession') || {}).value || 'HT1';
  DB.attendance[sess + '_' + personKey] = val;
  persistDb();
  renderCheckinModule();
}
function markAllPresentFiltered() {
  var curCat = getCurrentActiveSessionCategory();
  if (!canUserMarkAttendanceInCategory(curCat)) {
    showToast('Tài khoản của bạn chỉ xem mục điểm danh này, không được chỉnh sửa!', 'error');
    return;
  }
  var sess = APP.activeAttSession || (document.getElementById('selAttSession') || {}).value || 'HT1';
  var campFlt = document.getElementById('selAttCamp').value;
  if (curCat === 'hd_btc') {
    getBtcAttendanceRoster().forEach(function (p) {
      if (!campFlt || p.MaTrai === campFlt) DB.attendance[sess + '_' + p.keyId] = 'present';
    });
  } else {
    DB.regs.forEach(function (r) {
      if (canUserViewCamp(r.MaTrai) && (!campFlt || r.MaTrai === campFlt)) {
        DB.attendance[sess + '_' + (r.Email || r.MSSV)] = 'present';
      }
    });
  }
  persistDb();
  renderCheckinModule();
  showToast('Đã đánh dấu Có mặt cho toàn bộ danh sách đang mở!');
}
function clearFilteredAttendance() {
  var curCat = getCurrentActiveSessionCategory();
  if (!canUserMarkAttendanceInCategory(curCat)) {
    showToast('Tài khoản của bạn không có quyền xóa dữ liệu điểm danh ở mục này!', 'error');
    return;
  }
  var sess = APP.activeAttSession || (document.getElementById('selAttSession') || {}).value || 'HT1';
  var campFlt = document.getElementById('selAttCamp').value;
  askActionConfirm('Xóa điểm danh danh sách đang lọc', 'Bạn muốn đặt lại trạng thái điểm danh về trống cho danh sách đang hiển thị ở hoạt động này?', 'Xóa ĐD danh sách này', function () {
    if (curCat === 'hd_btc') {
      getBtcAttendanceRoster().forEach(function (p) {
        if (!campFlt || p.MaTrai === campFlt) {
          var k1 = sess + '_' + p.keyId;
          var k2 = 'NOTE_' + sess + '_' + p.keyId;
          delete DB.attendance[k1];
          delete DB.attendance[k2];
          recordDeletedAttendanceKey(k1);
          recordDeletedAttendanceKey(k2);
        }
      });
    } else {
      DB.regs.forEach(function (r) {
        if (canUserViewCamp(r.MaTrai) && (!campFlt || r.MaTrai === campFlt)) {
          var pk = r.Email || r.MSSV;
          var rk1 = sess + '_' + pk;
          var rk2 = 'NOTE_' + sess + '_' + pk;
          delete DB.attendance[rk1];
          delete DB.attendance[rk2];
          recordDeletedAttendanceKey(rk1);
          recordDeletedAttendanceKey(rk2);
        }
      });
    }
    persistDb();
    renderCheckinModule();
    showToast('Đã xóa trạng thái điểm danh của danh sách đang lọc.');
  });
}
function switchEvalTab(groupKey) {
  APP.evalGroup = groupKey;
  document.querySelectorAll('#evalSubTabs .subtab-btn').forEach(function (b) {
    b.classList.toggle('active', b.dataset.eval === groupKey);
  });
  renderEvaluationModule();
}
function renderEvaluationModule() {}
function switchEvalTab() {}
function populateEvalStudentPicker() {}
function applyEvalStudent() {}
function classifyEvalScore() { return ''; }
function updateEvalLiveSum() {}
function saveEvaluationRecord() {}
function deleteEvaluation() {}
function printSingleCertificate() {}
function switchStudentsSub(sub) {
  if (!canEditStudentsModule() && sub !== 'reg') {
    showToast('Chỉ Quản trị viên (Admin) mới có quyền truy cập Kho Sinh viên KTX và công cụ đồng bộ!', 'error');
    sub = 'reg';
  }
  APP.studentsSub = sub;
  var fltStatus = document.getElementById('fltMasterStatus');
  if (sub === 'unreg' && fltStatus) fltStatus.value = 'unreg';else if (sub === 'master' && fltStatus && fltStatus.value === 'unreg') fltStatus.value = 'all';
  var showMasterTable = canEditStudentsModule() && (sub === 'master' || sub === 'unreg');
  var showPreRegPane = canEditStudentsModule() && sub === 'prereg';
  var showRegPane = !showMasterTable && !showPreRegPane;
  document.getElementById('subPaneStdReg').classList.toggle('hidden', !showRegPane);
  document.getElementById('subPaneStdMaster').classList.toggle('hidden', !showMasterTable);
  var preEl = document.getElementById('subPaneStdPreReg');
  if (preEl) preEl.classList.toggle('hidden', !showPreRegPane);
  document.getElementById('btnStdSubReg').classList.toggle('active', showRegPane);
  document.getElementById('btnStdSubMaster').classList.toggle('active', sub === 'master');
  var btnUnreg = document.getElementById('btnStdSubUnreg');
  if (btnUnreg) btnUnreg.classList.toggle('active', sub === 'unreg');
  var btnPre = document.getElementById('btnStdSubPreReg');
  if (btnPre) btnPre.classList.toggle('active', showPreRegPane);
  renderStudentsModule();
}
function getFilteredRegList() {
  var camp = document.getElementById('fltStdCamp').value;
  var gt = document.getElementById('fltStdGender').value;
  var q = String(document.getElementById('fltStdQuery').value || '').trim().toLowerCase();
  var qMssv = normMssvClient(q);
  var viewAllCampers = canViewAllCampersInStudentsTab();
  return DB.regs.filter(function (r) {
    if (!viewAllCampers && !canUserViewCamp(r.MaTrai)) return false;
    if (camp && r.MaTrai !== camp) return false;
    if (gt && r.GioiTinh !== gt) return false;
    if (q) {
      var sv = findStudentInMasterByMssvOrRaw(r.MSSV) || {};
      var hay = "".concat(r.MSSV, " ").concat(normMssvClient(r.MSSV), " ").concat(r.HoTen, " ").concat(r.PhongO, " ").concat(r.Email, " ").concat(r.NganhHoc, " ").concat(r.SDT || sv.SDT || '').toLowerCase();
      if (!hay.includes(q) && !(qMssv && hay.includes(qMssv.toLowerCase()))) return false;
    }
    return true;
  });
}
function renderStudentsModule() {
  var isAdmin = canEditStudentsModule();
  var viewAllCampers = canViewAllCampersInStudentsTab();
  var allowedCamps = getAllowedCampsForUser();
  var isCampScoped = !viewAllCampers && Array.isArray(allowedCamps);
  var toggleId = function toggleId(id, show) {
    var el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', !show);
  };
  toggleId('cardStdMasterSv', isAdmin);
  toggleId('cardStdUnregSv', isAdmin);
  toggleId('cardStdPreRegSync', isAdmin);
  toggleId('studentsPortalControlCard', isAdmin);
  toggleId('btnTopAdminRegCamper', isAdmin);
  toggleId('btnStdSubMaster', isAdmin);
  toggleId('btnStdSubUnreg', isAdmin);
  toggleId('btnStdSubPreReg', isAdmin);
  toggleId('btnRegBarAdminAdd', isAdmin);
  toggleId('btnRegBarResendFiltered', isAdmin);
  toggleId('btnRegBarResendUnsent', isAdmin);
  toggleId('thRegActionsCol', isAdmin);
  toggleId('badgeStudentsViewOnly', !isAdmin);
  var kpiGrid = document.getElementById('studentsKpiGrid');
  if (kpiGrid) {
    kpiGrid.className = isAdmin ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-xs' : 'grid grid-cols-1 gap-3 text-xs';
  }
  if (!isAdmin && APP.studentsSub !== 'reg') {
    APP.studentsSub = 'reg';
    toggleId('subPaneStdReg', true);
    toggleId('subPaneStdMaster', false);
    toggleId('subPaneStdPreReg', false);
  }
  if (isAdmin) {
    document.getElementById('chkPortalOpen').checked = String(DB.config.MoDangKy || 'TRUE').toUpperCase() === 'TRUE';
    document.getElementById('inpDeadlineCamp').value = DB.config.HanDangKyTrai || '';
    document.getElementById('inpDeadlineSize').value = DB.config.HanDangKySizeAo || '';
  }
  var selCamp = document.getElementById('fltStdCamp');
  var prev = selCamp.value;
  if (isCampScoped) {
    var visCamps = getVisibleCampsList();
    if (visCamps.length <= 1) {
      var onlyC = visCamps[0];
      selCamp.innerHTML = onlyC ? "<option value=\"".concat(esc(onlyC.MaTrai), "\">").concat(esc(onlyC.TenTrai), " (Ti\u1EC3u tr\u1EA1i ph\u1EE5 tr\xE1ch)<\/option>") : "<option value=\"__NONE__\">Ch\u01B0a \u0111\u01B0\u1EE3c g\xE1n M\xE3 Ti\u1EC3u tr\u1EA1i<\/option>";
      selCamp.value = onlyC ? onlyC.MaTrai : '__NONE__';
    } else {
      selCamp.innerHTML = "<option value=\"\">C\xE1c ti\u1EC3u tr\u1EA1i ph\u1EE5 tr\xE1ch (".concat(visCamps.length, ")<\/option>") + visCamps.map(function (c) {
        return "<option value=\"".concat(c.MaTrai, "\" ").concat(c.MaTrai === prev ? 'selected' : '', ">").concat(esc(c.TenTrai), "<\/option>");
      }).join('');
    }
  } else {
    selCamp.innerHTML = "<option value=\"\">T\u1EA5t c\u1EA3 15 Ti\u1EC3u tr\u1EA1i<\/option>" + DB.camps.map(function (c) {
      return "<option value=\"".concat(c.MaTrai, "\" ").concat(c.MaTrai === prev ? 'selected' : '', ">").concat(esc(c.TenTrai), "<\/option>");
    }).join('');
  }
  var isBtcViewingAll15 = !!(APP.user && APP.user.role === 'thanh_vien_btc' && !selCamp.value);
  toggleId('btnStdExportExcel', !isBtcViewingAll15);
  toggleId('btnStdExportCsv', !isBtcViewingAll15);
  var scopedTotalCampers = viewAllCampers ? DB.regs.length : DB.regs.filter(function (r) {
    return canUserViewCamp(r.MaTrai);
  }).length;
  var lblTitle = document.getElementById('lblCardCampersTitle');
  var lblSub = document.getElementById('lblCardCampersSub');
  if (lblTitle) {
    lblTitle.innerText = isCampScoped ? 'DANH SÁCH TRẠI SINH TIỂU TRẠI PHỤ TRÁCH (' + (allowedCamps.join(', ') || 'Chưa gán') + ')' : 'DANH SÁCH TRẠI SINH (ĐÃ ĐĂNG KÝ TRẠI)';
  }
  if (lblSub) {
    lblSub.innerHTML = isCampScoped ? 'Chỉ hiển thị Trại sinh thuộc Tiểu trại bạn phụ trách / điều hành' : 'Bảng <code>DangKyTrai<\/code> • Sinh viên đã đăng ký tiểu trại';
  }
  var elCampers = document.getElementById('kpiCountCampers');
  if (elCampers) elCampers.innerText = scopedTotalCampers;
  document.getElementById('cntRegBadge').innerText = scopedTotalCampers;
  var regs = getFilteredRegList();
  var colSpanEmpty = isAdmin ? 11 : 10;
  var stdRegLimit = APP.expandFullTable.stdreg ? regs.length : 60;
  var visRegSlice = regs.slice(0, stdRegLimit);
  var stdRegRowsHtml = visRegSlice.map(function (r, i) {
    var mailOk = r.TrangThaiMail === 'Đã gửi' || r.TrangThaiMail === 'Đã gửi lại' || r.TrangThaiMail === 'Đã ĐK trước';
    var svFull = findStudentInMasterByMssvOrRaw(r.MSSV) || {};
    var sdt = r.SDT || svFull.SDT || '-';
    var adminActionsTd = isAdmin ? "<td data-label=\"Thao tác\" class=\"py-2 px-2.5 text-center whitespace-nowrap space-x-1 mob-actions-wrap\">\n        <button type=\"button\" onclick=\"openAdminRegisterCamperModal('".concat(esc(r.MSSV || r.Email), "', '").concat(esc(r.MaTrai), "')\" class=\"px-2 py-1 sm:py-0.5 rounded bg-amber-50 text-amber-900 font-bold hover:bg-amber-100\" title=\"\u0110\u1ED5i tr\u1EA1i ho\u1EB7c \u0111\u1ED5i size \xE1o\">\u0110\u1ED5i tr\u1EA1i<\/button>\n        ").concat(isStandingBtcUser() ? '' : "<button type=\"button\" onclick=\"openQuickRoleByMssvModal('".concat(esc(r.MaTrai), "', 'TraiTruong', '").concat(esc(r.MSSV), "')\" class=\"px-2 py-1 sm:py-0.5 rounded bg-purple-50 text-purple-800 font-bold hover:bg-purple-100\" title=\"B\u1ED5 nhi\u1EC7m l\xE0m Tr\u1EA1i tr\u01B0\u1EDFng, Tr\u1EA1i ph\xF3, BTC ho\u1EB7c Th\u1EE7 qu\u1EF9\">G\xE1n ch\u1EE9c v\u1EE5<\/button>"), "\n        <button type=\"button\" onclick=\"resendOneEmail('").concat(esc(r.Email), "')\" class=\"px-2 py-1 sm:py-0.5 rounded bg-blue-50 text-blue-700 font-bold hover:bg-blue-100\">G\u1EEDi Mail<\/button>\n        <button type=\"button\" onclick=\"removeRegByAdmin('").concat(esc(r.Email), "')\" class=\"px-2 py-1 sm:py-0.5 rounded bg-red-50 text-red-700 font-bold hover:bg-red-100\" title=\"H\u1EE7y t\u01B0 c\xE1ch Tr\u1EA1i sinh (v\u1EABn gi\u1EEF h\u1ED3 s\u01A1 trong DataSinhVien)\">H\u1EE7y \u0110K<\/button>\n      <\/td>") : '';
    var pUrlRow = getCamperPortraitUrl(r, DB);
    return '<tr class="hover:bg-stone-50">' +
      '<td data-label="STT" class="py-2 px-2.5">' + (i + 1) + '</td>' +
      '<td data-label="Tiểu trại" class="py-2 px-2.5"><span class="px-2 py-0.5 rounded bg-red-100 text-red-800 font-extrabold">' + esc(r.MaTrai) + '</span></td>' +
      '<td data-label="MSSV" class="py-2 px-2.5 font-semibold text-slate-900">' + esc(r.MSSV) + '</td>' +
      '<td data-label="Họ tên & Email" class="py-2 px-2.5"><div><div class="font-bold text-slate-800">' + esc(r.HoTen) + '</div><div class="text-[11px] text-stone-400 break-all">' + esc(r.Email) + '</div></div></td>' +
      '<td data-label="Giới tính" class="py-2 px-2.5 text-center">' + esc(r.GioiTinh) + '</td>' +
      '<td data-label="Phòng KTX" class="py-2 px-2.5">' + esc(r.PhongO) + '</td>' +
      '<td data-label="Khoa / Ngành" class="py-2 px-2.5">' + esc(r.NganhHoc) + '</td>' +
      '<td data-label="Số ĐT" class="py-2 px-2.5 whitespace-nowrap">' + esc(sdt) + '</td>' +
      '<td data-label="Size & Ảnh thẻ" class="py-2 px-2.5 text-center">' +
        (r.SizeAo ? ('<span class="font-extrabold text-red-700">Size ' + esc(r.SizeAo) + '</span>') : '<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 font-bold">Chưa Size</span>') +
        (pUrlRow ? (' <button type="button" onclick="openCamperPortraitModal(\'' + esc(r.MSSV || r.Email) + '\')" class="ml-1 px-1.5 py-0.5 rounded bg-sky-100 hover:bg-sky-200 text-sky-800 text-[10px] font-extrabold">📷 Ảnh</button>') : ' <span class="ml-1 text-[10px] text-stone-400">• Thiếu ảnh</span>') +
      '</td>' +
      '<td data-label="TT Mail ĐK" class="py-2 px-2.5"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold ' + (mailOk ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800') + '">' + esc(r.TrangThaiMail || 'Chưa gửi') + '</span></td>' +
      adminActionsTd +
    '</tr>';
  }).join('');
  if (regs.length > stdRegLimit) {
    stdRegRowsHtml += '<tr><td colspan="' + colSpanEmpty + '" class="py-3 text-center bg-amber-50/70"><button type="button" onclick="APP.expandFullTable.stdreg=true; renderStudentsModule();" class="px-4 py-2 rounded-xl bg-white hover:bg-amber-100 text-red-800 border border-amber-300 font-extrabold text-xs">👇 Xem đầy đủ tất cả ' + regs.length + ' Trại sinh (đang hiển thị 60 dòng đầu)</button></td></tr>';
  }
  document.getElementById('tbodyRegStudents').innerHTML = regs.length ? stdRegRowsHtml : "<tr><td colspan=\"".concat(colSpanEmpty, "\" class=\"py-6 text-center text-stone-400\">Ch\u01B0a c\xF3 Tr\u1EA1i sinh n\xE0o kh\u1EDBp b\u1ED9 l\u1ECDc trong ph\u1EA1m vi hi\u1EC3n th\u1ECB.<\/td><\/tr>");
  if (!isAdmin) {
    var tbMaster = document.getElementById('tbodyMasterStudents');
    if (tbMaster) tbMaster.innerHTML = '';
    return;
  }
  var regByMssvOrEmail = {};
  DB.regs.forEach(function (r) {
    var mk = normMssvClient(r.MSSV);
    if (mk) regByMssvOrEmail['M_' + mk] = r;
    if (r.Email) regByMssvOrEmail['E_' + r.Email.toLowerCase()] = r;
  });
  var getRegForStudent = function getRegForStudent(s) {
    var mk = normMssvClient(s.MSSV);
    return mk && regByMssvOrEmail['M_' + mk] || s.Email && regByMssvOrEmail['E_' + s.Email.toLowerCase()] || null;
  };
  var totalMaster = DB.students.length;
  var unregCount = DB.students.filter(function (s) {
    return !getRegForStudent(s);
  }).length;
  var elMaster = document.getElementById('kpiCountMasterSv');
  var elUnreg = document.getElementById('kpiCountUnregSv');
  if (elMaster) elMaster.innerText = totalMaster;
  if (elUnreg) elUnreg.innerText = unregCount;
  document.getElementById('cntMasterBadge').innerText = totalMaster;
  var cntUnregBadge = document.getElementById('cntUnregBadge');
  if (cntUnregBadge) cntUnregBadge.innerText = unregCount;
  var mq = String((document.getElementById('fltMasterQuery') || {}).value || '').trim().toLowerCase();
  var mqMssv = normMssvClient(mq);
  var stFilter = APP.studentsSub === 'unreg' ? 'unreg' : (document.getElementById('fltMasterStatus') || {}).value || 'all';
  var bannerEl = document.getElementById('lblMasterPaneBanner');
  if (bannerEl) {
    bannerEl.innerHTML = stFilter === 'unreg' ? "<b>Ph\xE2n quy\u1EC1n Admin \u2022 Danh s\xE1ch Sinh vi\xEAn ch\u01B0a \u0111\u0103ng k\xFD tr\u1EA1i (".concat(unregCount, " SV):<\/b> C\xE1c sinh vi\xEAn c\xF3 trong Kho KTX nh\u01B0ng ch\u01B0a \u0111\u0103ng k\xFD v\xE0o b\u1EA5t k\u1EF3 ti\u1EC3u tr\u1EA1i n\xE0o.") : "<b>Ph\xE2n quy\u1EC1n Admin \u2022 Kho Sinh vi\xEAn KTX (DataSinhVien):<\/b> T\u1EF1 \u0111\u1ED9ng b\u1ED5 sung & c\u1EADp nh\u1EADt t\u1EEB sheet <b>Data sv<\/b> (kh\xF4ng x\xF3a khi <b>Data sv<\/b> gi\u1EA3m).";
  }
  var masters = DB.students.filter(function (s) {
    var reg = getRegForStudent(s);
    if (stFilter === 'unreg' && reg) return false;
    if (stFilter === 'reg' && !reg) return false;
    if (mq) {
      var hay = "".concat(s.Email, " ").concat(s.MSSV, " ").concat(normMssvClient(s.MSSV), " ").concat(s.HoTen, " ").concat(s.PhongO, " ").concat(s.NganhHoc, " ").concat(s.SDT || '', " ").concat(s.Lop || '', " ").concat(s.Khoa || '').toLowerCase();
      if (!hay.includes(mq) && !(mqMssv && hay.includes(mqMssv.toLowerCase()))) return false;
    }
    return true;
  });
  var stdMasterLimit = APP.expandFullTable.stdmaster ? masters.length : 60;
  var visMasterSlice = masters.slice(0, stdMasterLimit);
  var masterRowsHtml = visMasterSlice.map(function (s, i) {
    var reg = getRegForStudent(s);
    var dobSdt = [s.NgaySinh, s.SDT].filter(Boolean).join(' • ') || '-';
    var lopKhoaNganh = [s.Lop, s.Khoa || s.NganhHoc].filter(Boolean).join(' • ') || s.NganhHoc || '-';
    return "\n    <tr class=\"hover:bg-stone-50\">\n      <td data-label=\"STT\" class=\"py-2 px-2.5\">".concat(i + 1, "<\/td>\n      <td data-label=\"MSSV\" class=\"py-2 px-2.5 font-bold text-slate-900 whitespace-nowrap\">").concat(esc(s.MSSV), "<\/td>\n      <td data-label=\"Họ và tên\" class=\"py-2 px-2.5 font-bold text-slate-800\">").concat(esc(s.HoTen), "<\/td>\n      <td data-label=\"Giới tính\" class=\"py-2 px-2.5 text-center\">").concat(esc(s.GioiTinh), "<\/td>\n      <td data-label=\"NS / SĐT\" class=\"py-2 px-2.5 whitespace-nowrap text-stone-600\">").concat(esc(dobSdt), "<\/td>\n      <td data-label=\"Phòng KTX\" class=\"py-2 px-2.5\">").concat(esc(s.PhongO || '-'), "<\/td>\n      <td data-label=\"Lớp / Khoa\" class=\"py-2 px-2.5\">").concat(esc(lopKhoaNganh), "<\/td>\n      <td data-label=\"Email\" class=\"py-2 px-2.5 text-blue-700 font-medium break-all\">").concat(esc(s.Email), "<\/td>\n      <td data-label=\"Trạng thái\" class=\"py-2 px-2.5 text-center whitespace-nowrap\">\n        ").concat(reg ? "<span class=\"px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold\">Tr\u1EA1i sinh ".concat(esc(reg.MaTrai), "<\/span>") : "<span class=\"px-2 py-0.5 rounded-full bg-stone-100 text-stone-500 text-[10px] font-semibold\">Ch\u01B0a \u0110K tr\u1EA1i<\/span>", "\n      <\/td>\n      <td data-label=\"Thao tác\" class=\"py-2 px-2.5 text-center whitespace-nowrap space-x-1 mob-actions-wrap\">\n        <button type=\"button\" onclick=\"openAdminRegisterCamperModal('").concat(esc(s.MSSV), "', '").concat(esc(reg ? reg.MaTrai : ''), "')\" class=\"px-2 py-1 sm:py-0.5 rounded bg-red-50 text-red-700 font-extrabold hover:bg-red-100\">").concat(reg ? 'Đổi trại' : '+ ĐK Trại', "<\/button>\n        ").concat(isStandingBtcUser() ? '' : "<button type=\"button\" onclick=\"openQuickRoleByMssvModal('".concat(esc(reg ? reg.MaTrai : 'TT01'), "', 'TraiTruong', '").concat(esc(s.MSSV), "')\" class=\"px-2 py-1 sm:py-0.5 rounded bg-amber-50 text-amber-900 font-bold hover:bg-amber-100\" title=\"Ch\u1ECDn l\xE0m Tr\u1EA1i tr\u01B0\u1EDFng, Tr\u1EA1i ph\xF3, BTC...\">G\xE1n ch\u1EE9c v\u1EE5<\/button>"), "\n        <button type=\"button\" onclick=\"openStudentMasterModal('").concat(esc(s.Email), "')\" class=\"px-2 py-1 sm:py-0.5 rounded bg-blue-50 text-blue-700 font-bold hover:bg-blue-100\">S\u1EEDa<\/button>\n      <\/td>\n    <\/tr>");
  }).join('');
  if (masters.length > stdMasterLimit) {
    masterRowsHtml += '<tr><td colspan="10" class="py-3 text-center bg-blue-50/70"><button type="button" onclick="APP.expandFullTable.stdmaster=true; renderStudentsModule();" class="px-4 py-2 rounded-xl bg-white hover:bg-blue-100 text-blue-800 border border-blue-300 font-extrabold text-xs">👇 Xem đầy đủ tất cả ' + masters.length + ' Sinh viên (đang hiển thị 60 dòng đầu để cuộn mượt trên di động)</button></td></tr>';
  }
  document.getElementById('tbodyMasterStudents').innerHTML = masters.length ? masterRowsHtml : "<tr><td colspan=\"10\" class=\"py-6 text-center text-stone-400\">Kh\xF4ng c\xF3 sinh vi\xEAn n\xE0o kh\u1EDBp \u0111i\u1EC1u ki\u1EC7n l\u1ECDc.<\/td><\/tr>";
}
function exportMasterStudentsExcel() {
  if (!isAdminUser()) {
    showToast('Chỉ Admin mới được xuất danh sách Kho Sinh viên KTX!', 'error');
    return;
  }
  var regMap = {};
  DB.regs.forEach(function (r) {
    var mk = normMssvClient(r.MSSV);
    if (mk) regMap[mk] = r;
  });
  var stFilter = APP.studentsSub === 'unreg' ? 'unreg' : (document.getElementById('fltMasterStatus') || {}).value || 'all';
  var list = DB.students.filter(function (s) {
    var reg = regMap[normMssvClient(s.MSSV)];
    if (stFilter === 'unreg' && reg) return false;
    if (stFilter === 'reg' && !reg) return false;
    return true;
  });
  var rows = list.map(function (s, i) {
    var reg = regMap[normMssvClient(s.MSSV)];
    return {
      'STT': i + 1,
      'MSSV': s.MSSV,
      'Họ và tên': s.HoTen,
      'Giới tính': s.GioiTinh,
      'Ngày sinh': s.NgaySinh || '',
      'Số điện thoại': s.SDT || '',
      'Phòng KTX': s.PhongO || '',
      'Lớp': s.Lop || '',
      'Khoa': s.Khoa || '',
      'Ngành học': s.NganhHoc || '',
      'Email': s.Email,
      'Trạng thái': reg ? 'Đã ĐK ' + reg.MaTrai : 'Chưa đăng ký trại'
    };
  });
  downloadExcelWorkbook([{
    name: stFilter === 'unreg' ? 'SV_ChuaDangKyTrai' : 'Kho_SinhVien_KTX',
    rows: rows
  }], stFilter === 'unreg' ? 'DS_SinhVien_ChuaDangKyTrai_2027.xlsx' : 'Kho_SinhVien_KTX_DataSinhVien_2027.xlsx');
}
function triggerSyncDataSvFromServer() {
  if (!isAdminUser()) {
    showToast('Chỉ Admin mới có quyền đồng bộ Kho Sinh viên KTX!', 'error');
    return;
  }
  var btn = document.getElementById('btnSyncDataSvNow');
  if (isGasRuntime()) {
    if (btn) {
      btn.disabled = true;
      btn.innerText = 'Đang đồng bộ...';
    }
    google.script.run.withSuccessHandler(function (res) {
      if (btn) {
        btn.disabled = false;
        btn.innerText = 'Đồng bộ Data sv';
      }
      if (!res || !res.success) {
        showToast(res ? res.message : 'Không thể đồng bộ sheet Data sv!', 'error');
        return;
      }
      applyLoadedGasDb(res);
      renderCurrentAndGlobal();
      showToast(res.message || 'Đã đồng bộ đầy đủ thông tin từ Data sv sang DataSinhVien!');
    }).withFailureHandler(function (err) {
      if (btn) {
        btn.disabled = false;
        btn.innerText = 'Đồng bộ Data sv';
      }
      showToast('Lỗi gọi Apps Script: ' + (err && err.message ? err.message : err), 'error');
    }).syncDataSvNowGas(JSON.stringify(buildClientUserContext()));
    return;
  }
  showToast("Ch\u1EBF \u0111\u1ED9 xem tr\u01B0\u1EDBc: Hi\u1EC7n c\xF3 ".concat(DB.students.length, " sinh vi\xEAn trong Kho SV KTX v\xE0 ").concat(DB.regs.length, " Tr\u1EA1i sinh. Tr\xEAn Google Sheets, n\xFAt n\xE0y t\u1EF1 \u0111\u1ED9ng c\u1EADp nh\u1EADt t\u1EEB sheet \"Data sv\" sang \"DataSinhVien\"!"), 'info');
}
function triggerSyncDsdkCampList() {
  if (!canSyncDsdkCampList()) {
    showToast('Chỉ Quản trị viên (Admin) mới có quyền thực hiện đồng bộ danh sách trại!', 'error');
    return;
  }
  var btns = ['btnTopSyncDsdk', 'btnCampsSyncDsdk', 'btnSyncPreRegCard', 'btnPortalCtrlSyncDsdk', 'btnRunPreRegSheetSync'].map(function (id) {
    return document.getElementById(id);
  }).filter(Boolean);
  if (isGasRuntime()) {
    var origLabels = btns.map(function (b) {
      return b.innerHTML;
    });
    btns.forEach(function (b) {
      b.disabled = true;
      b.innerText = 'Đang đồng bộ DSDK...';
    });
    showToast('Đang đồng bộ tự động: DSDK (Cột G→V) + DataSinhVien → Data trại đã đăng ký (Cột I: TT01..TT15) → Trại sinh...', 'info');
    google.script.run.withSuccessHandler(function (res) {
      btns.forEach(function (b, i) {
        b.disabled = false;
        b.innerHTML = origLabels[i];
      });
      refreshIcons();
      if (!res || !res.success) {
        showToast(res ? res.message : 'Không thể đồng bộ từ sheet DSDK!', 'error');
        return;
      }
      applyLoadedGasDb(res);
      renderCurrentAndGlobal();
      showToast(res.message || 'Đã đồng bộ hoàn tất DSDK sang Data trại đã đăng ký & Danh sách Trại sinh!');
    }).withFailureHandler(function (err) {
      btns.forEach(function (b, i) {
        b.disabled = false;
        b.innerHTML = origLabels[i];
      });
      refreshIcons();
      showToast('Lỗi gọi Apps Script: ' + (err && err.message ? err.message : err), 'error');
    }).syncCampListFromDsdkGas(JSON.stringify(buildClientUserContext()));
    return;
  }
  switchTab('students');
  switchStudentsSub('prereg');
  showToast('Trên link Google Apps Script, nút "Đồng bộ DS trại" tự động đọc trực tiếp sheet DSDK (Cột G→V dấu X) sang Data trại đã đăng ký (Cột I: TT01..TT15). Trên bản xem trước, bạn có thể tải file Excel DSDK lên tại đây để thử ngay!', 'info');
}
function extractRecordsFromDsdkMatrixArray(aoa) {
  if (!Array.isArray(aoa) || aoa.length < 2) return null;
  var row1 = (aoa[0] || []).map(function (x) {
    return String(x == null ? '' : x).trim();
  });
  if (row1.length < 7) return null;
  var hasXInMatrix = false;
  for (var r = 1; r < Math.min(40, aoa.length); r++) {
    var rw = aoa[r] || [];
    for (var c = 6; c <= Math.min(21, rw.length - 1); c++) {
      var cell = String(rw[c] == null ? '' : rw[c]).trim();
      if (/^[xX✕✖✗✓✔]$/.test(cell)) {
        hasXInMatrix = true;
        break;
      }
    }
    if (hasXInMatrix) break;
  }
  if (!hasXInMatrix) return null;
  var campMapCols = {};
  var seq = 0;
  for (var _c = 6; _c <= Math.min(21, row1.length - 1); _c++) {
    var h = row1[_c] || '';
    var code = normalizeCampCodeClient(h);
    if (!code && h) {
      seq++;
      if (seq <= 15) code = 'TT' + (seq < 10 ? '0' + seq : String(seq));
    } else if (code) {
      var n = parseInt(code.slice(2), 10);
      if (n > seq) seq = n;
    } else if (!h && _c <= 20) {
      var posN = _c - 6 + 1;
      code = 'TT' + (posN < 10 ? '0' + posN : String(posN));
    }
    if (code) campMapCols[_c] = {
      code: code,
      name: h || code
    };
  }
  var cMssv = -1,
    bestHits = 0;
  for (var _c2 = 0; _c2 < Math.min(6, row1.length); _c2++) {
    var hl = row1[_c2].toLowerCase();
    if (hl.indexOf('mssv') !== -1 || hl.indexOf('mã sv') !== -1 || hl.indexOf('ma sv') !== -1 || hl.indexOf('mã số') !== -1) {
      cMssv = _c2;
      break;
    }
    var hits = 0;
    for (var _r2 = 1; _r2 < Math.min(25, aoa.length); _r2++) {
      var v = String((aoa[_r2] || [])[_c2] || '').trim();
      var dg = v.replace(/[^0-9]/g, '');
      if (dg.length >= 6 && !/^0[35789]\d{8}$/.test(dg) && v.indexOf('@') === -1) hits++;
    }
    if (hits > bestHits) {
      bestHits = hits;
      cMssv = _c2;
    }
  }
  if (cMssv === -1) cMssv = 1;
  var out = [];
  for (var _r3 = 1; _r3 < aoa.length; _r3++) {
    var _rw = aoa[_r3] || [];
    var mssv = String(_rw[cMssv] || '').trim();
    if (!mssv || mssv.toLowerCase() === 'mssv') continue;
    var picked = null;
    for (var _c3 = 6; _c3 <= Math.min(21, _rw.length - 1); _c3++) {
      var _cell = String(_rw[_c3] == null ? '' : _rw[_c3]).trim();
      if (campMapCols[_c3] && /^[xX✕✖✗✓✔]$/.test(_cell)) {
        picked = campMapCols[_c3];
        break;
      }
    }
    if (picked) {
      out.push({
        'MSSV': mssv,
        'Mã trại': picked.code,
        'Ghi chú': 'DSDK: ' + picked.name
      });
    }
  }
  return out.length ? out : null;
}
function triggerSyncPreRegFromServer() {
  var overwriteCamp = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : true;
  if (!canSyncDsdkCampList()) {
    showToast('Chỉ Admin mới có quyền đồng bộ danh sách trại đã đăng ký trước!', 'error');
    return;
  }
  var btn = document.getElementById('btnRunPreRegSheetSync');
  if (isGasRuntime()) {
    if (btn) {
      btn.disabled = true;
      btn.innerText = 'Đang đồng bộ từ Google Sheets...';
    }
    google.script.run.withSuccessHandler(function (res) {
      if (btn) {
        btn.disabled = false;
        btn.innerText = 'Đồng bộ ngay từ Sheet "Data trại đã đăng ký"';
      }
      if (!res || !res.success) {
        showToast(res ? res.message : 'Lỗi đồng bộ sheet Data trại đã đăng ký!', 'error');
        return;
      }
      applyLoadedGasDb(res);
      APP.studentsSub = 'reg';
      renderCurrentAndGlobal();
      switchStudentsSub('reg');
      showToast(res.message || 'Đã đồng bộ danh sách trại đã đăng ký trước đó!');
    }).withFailureHandler(function (err) {
      if (btn) {
        btn.disabled = false;
        btn.innerText = 'Đồng bộ ngay từ Sheet "Data trại đã đăng ký"';
      }
      showToast('Lỗi gọi Apps Script: ' + (err && err.message ? err.message : err), 'error');
    }).syncPreRegNowGas(!!overwriteCamp, JSON.stringify(buildClientUserContext()));
    return;
  }
  showToast('Trên bản xem trước, bạn có thể tải lên file Excel (.xlsx/.csv) hoặc dán trực tiếp danh sách ở khung bên dưới để đồng bộ ngay! Khi chạy trên Google Apps Script, nút này đọc trực tiếp từ sheet "Data trại đã đăng ký".', 'info');
}
function downloadPreRegTemplateExcel() {
  if (!isAdminUser()) return;
  var sampleRows = [{
    'STT': 1,
    'MSSV': '4901104001',
    'Họ và tên': 'Nguyễn Minh Khôi',
    'Giới tính': 'Nam',
    'Số điện thoại': '0901234001',
    'Email': '4901104001@student.hcmue.edu.vn',
    'Phòng ở': 'P.201-A',
    'Ngành học': 'Sư phạm Toán học',
    'Mã trại': 'TT01',
    'Size áo': 'L',
    'Thời gian ĐK': nowVNStr(),
    'Ghi chú': 'Danh sách ĐK đợt trước'
  }, {
    'STT': 2,
    'MSSV': '5001901022',
    'Họ và tên': 'Trần Ngọc Thảo Vy',
    'Giới tính': 'Nữ',
    'Số điện thoại': '0901234002',
    'Email': '5001901022@student.hcmue.edu.vn',
    'Phòng ở': 'P.305-B',
    'Ngành học': 'Sư phạm Ngữ văn',
    'Mã trại': 'TT02',
    'Size áo': 'M',
    'Thời gian ĐK': nowVNStr(),
    'Ghi chú': 'Chỉ cần có MSSV + Mã trại cũng tự lấy thông tin từ DataSinhVien'
  }];
  downloadExcelWorkbook([{
    name: 'Data trại đã đăng ký',
    rows: sampleRows
  }], 'Mau_Sheet_Data_Trai_Da_Dang_Ky_2027.xlsx');
}
function mergePreRegRecordsIntoDb(rawObjects, overwriteCamp) {
  if (!isAdminUser()) return {
    added: 0,
    updated: 0,
    skipped: 0
  };
  var added = 0,
    updated = 0,
    skipped = 0;
  var stripKey = function stripKey(k) {
    return String(k || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
  };
  rawObjects.forEach(function (raw) {
    var normObj = {};
    Object.keys(raw || {}).forEach(function (k) {
      normObj[stripKey(k)] = raw[k];
    });
    var pick = function pick(keys) {
      var _loop = function _loop(i) {
        var foundKey = Object.keys(normObj).find(function (nk) {
          return nk === keys[i] || nk.indexOf(keys[i]) !== -1;
        });
        if (foundKey && String(normObj[foundKey] || '').trim() !== '') return {
          v: String(normObj[foundKey]).trim()
        };
      };
      for (var i = 0; i < keys.length; i++) {
        var _ret = _loop(i);
        if (_typeof(_ret) === "object") return _ret.v;
      }
      return '';
    };
    var mssvRaw = pick(['mssv', 'ma sv', 'ma sinh vien', 'masv']);
    var mk = normMssvClient(mssvRaw);
    var email = pick(['email', 'gmail']).toLowerCase();
    var maTrai = normalizeCampCodeClient(pick(['ma trai', 'matrai', 'tieu trai', 'trai dang ky', 'ten trai', 'trai']));
    if (!mk && !email || !maTrai) {
      skipped++;
      return;
    }
    var svRef = mk && findStudentInMasterByMssvOrRaw(mk) || email && DB.students.find(function (s) {
      return String(s.Email || '').toLowerCase() === email;
    }) || null;
    if (!email) {
      email = svRef && svRef.Email ? svRef.Email.toLowerCase() : mk ? mk.toLowerCase() + '@student.hcmue.edu.vn' : '';
    }
    var hoTen = pick(['ho va ten', 'ho ten', 'hoten', 'ten sinh vien']) || (svRef ? svRef.HoTen : mk || email);
    var gtRaw = pick(['gioi tinh', 'gioitinh', 'phai', 'gt']) || (svRef ? svRef.GioiTinh : 'Nam');
    var gioiTinh = gtRaw.toLowerCase().indexOf('nu') !== -1 || gtRaw.toLowerCase().indexOf('nữ') !== -1 ? 'Nữ' : 'Nam';
    var sdt = pick(['so dien thoai', 'dien thoai', 'sdt', 'phone']) || (svRef ? svRef.SDT : '');
    if (/^\d{9}$/.test(sdt) && /^[35789]/.test(sdt)) sdt = '0' + sdt;
    var phongO = pick(['phong o', 'phong ktx', 'phong']) || (svRef ? svRef.PhongO : '');
    var nganhHoc = pick(['nganh hoc', 'chuyen nganh', 'nganh', 'khoa']) || (svRef ? svRef.NganhHoc : '');
    var sizeAo = '';
    var thoiGian = pick(['thoi gian dk', 'ngay dk', 'thoi gian']) || nowVNStr();
    if (!svRef && (mk || email)) {
      DB.students.push({
        Email: email,
        MSSV: mssvRaw || mk,
        HoTen: hoTen,
        GioiTinh: gioiTinh,
        PhongO: phongO,
        NganhHoc: nganhHoc,
        LuotDoiTrai: 0,
        LuotDoiSize: 0,
        NgaySinh: '',
        SDT: sdt,
        Lop: '',
        Khoa: '',
        GhiChu: 'Đồng bộ từ DS trại đã ĐK trước'
      });
    }
    var existReg = DB.regs.find(function (r) {
      return mk && normMssvClient(r.MSSV) === mk || email && String(r.Email || '').toLowerCase() === email;
    });
    if (!existReg) {
      DB.regs.push({
        Email: email,
        MSSV: mssvRaw || (svRef ? svRef.MSSV : mk),
        HoTen: hoTen,
        GioiTinh: gioiTinh,
        PhongO: phongO,
        NganhHoc: nganhHoc,
        MaTrai: maTrai,
        ThoiGianDK: thoiGian,
        TrangThaiMail: 'Đã ĐK trước',
        ThoiGianGuiMail: '',
        SizeAo: sizeAo,
        SoLanDoiTrai: 0,
        SoLanDoiSize: 0,
        SDT: sdt
      });
      added++;
    } else {
      var chg = false;
      if (!existReg.HoTen && hoTen) {
        existReg.HoTen = hoTen;
        chg = true;
      }
      if (!existReg.PhongO && phongO) {
        existReg.PhongO = phongO;
        chg = true;
      }
      if (!existReg.NganhHoc && nganhHoc) {
        existReg.NganhHoc = nganhHoc;
        chg = true;
      }
      if (!existReg.SDT && sdt) {
        existReg.SDT = sdt;
        chg = true;
      }
      if (overwriteCamp) {
        if (maTrai && existReg.MaTrai !== maTrai) {
          existReg.MaTrai = maTrai;
          chg = true;
        }
        if (sizeAo && existReg.SizeAo !== sizeAo) {
          existReg.SizeAo = sizeAo;
          chg = true;
        }
      }
      if (chg) updated++;
    }
  });
  if (added > 0 || updated > 0) {
    persistDb();
    renderCurrentAndGlobal();
  }
  return {
    added: added,
    updated: updated,
    skipped: skipped
  };
}
function handleUploadPreRegExcel(fileInput) {
  if (!isAdminUser()) return;
  var file = fileInput && fileInput.files && fileInput.files[0];
  if (!file) return;
  var overwrite = !!(document.getElementById('chkPreRegOverwrite') || {}).checked;
  var reader = new FileReader();
  reader.onload = function (ev) {
    try {
      if (typeof XLSX === 'undefined') {
        showToast('Thư viện đọc Excel chưa sẵn sàng, vui lòng dùng khung Dán trực tiếp bên dưới!', 'error');
        return;
      }
      var wb = XLSX.read(ev.target.result, {
        type: 'array'
      });
      var dsdkName = wb.SheetNames.find(function (n) {
        return n.trim().toUpperCase() === 'DSDK';
      }) || wb.SheetNames[0];
      var targetSheet = wb.Sheets[dsdkName];
      var aoa = XLSX.utils.sheet_to_json(targetSheet, {
        header: 1,
        defval: ''
      });
      var matrixRecords = extractRecordsFromDsdkMatrixArray(aoa);
      var jsonRows = matrixRecords || XLSX.utils.sheet_to_json(targetSheet, {
        defval: ''
      });
      var res = mergePreRegRecordsIntoDb(jsonRows, overwrite);
      fileInput.value = '';
      switchStudentsSub('reg');
      showToast("\u0110\xE3 \u0111\u1ED3ng b\u1ED9 file \"".concat(file.name, "\": B\u1ED5 sung m\u1EDBi ").concat(res.added, " Tr\u1EA1i sinh, c\u1EADp nh\u1EADt ").concat(res.updated, " Tr\u1EA1i sinh!"));
    } catch (err) {
      showToast('Không đọc được file Excel: ' + (err && err.message ? err.message : err), 'error');
    }
  };
  reader.readAsArrayBuffer(file);
}
function processPastePreRegCampers() {
  if (!isAdminUser()) return;
  var rawTxt = String((document.getElementById('txtPreRegPaste') || {}).value || '').trim();
  if (!rawTxt) {
    showToast('Vui lòng dán danh sách trại sinh đã đăng ký trước vào ô!', 'error');
    return;
  }
  var overwrite = !!(document.getElementById('chkPreRegOverwrite') || {}).checked;
  var lines = rawTxt.split(/\r?\n/).map(function (l) {
    return l.trim();
  }).filter(Boolean);
  if (!lines.length) return;
  var splitLine = function splitLine(ln) {
    return (ln.indexOf('\t') !== -1 ? ln.split('\t') : ln.split(/[,;|]/)).map(function (c) {
      return c.trim();
    });
  };
  var firstCols = splitLine(lines[0]);
  var firstLow = firstCols.join(' ').toLowerCase();
  var hasHeader = firstLow.indexOf('mssv') !== -1 || firstLow.indexOf('mã trại') !== -1 || firstLow.indexOf('ma trai') !== -1 || firstLow.indexOf('tiểu trại') !== -1;
  var records = [];
  if (hasHeader) {
    var headers = firstCols;
    var _loop2 = function _loop2() {
      var cols = splitLine(lines[i]);
      var obj = {};
      headers.forEach(function (h, idx) {
        obj[h || 'col_' + idx] = cols[idx] || '';
      });
      records.push(obj);
    };
    for (var i = 1; i < lines.length; i++) {
      _loop2();
    }
  } else {
    lines.forEach(function (ln) {
      var cols = splitLine(ln);
      if (cols.length < 2) return;
      var mssv = '',
        maTrai = '',
        sizeAo = '',
        hoTen = '',
        gt = '',
        sdt = '';
      cols.forEach(function (tok) {
        if (!tok) return;
        var up = tok.toUpperCase();
        if (!maTrai && normalizeCampCodeClient(tok) && (up.indexOf('TT') === 0 || /^\d{1,2}$/.test(tok) || tok.length <= 18)) {
          var cand = normalizeCampCodeClient(tok);
          if (cand && !/^\d{7,12}$/.test(tok)) {
            maTrai = cand;
            return;
          }
        }
        if (!sizeAo && /^(XS|S|M|L|XL|XXL|XXXL|2XL|3XL)$/i.test(tok)) {
          sizeAo = up.replace('2XL', 'XXL').replace('3XL', 'XXXL');
          return;
        }
        if (!sdt && /^0\d{9,10}$/.test(tok)) {
          sdt = tok;
          return;
        }
        if (!gt && /^(nam|nữ|nu)$/i.test(tok)) {
          gt = tok;
          return;
        }
        if (!mssv && tok.replace(/[^0-9]/g, '').length >= 6 && !/^0\d{9,10}$/.test(tok)) {
          mssv = tok;
          return;
        }
        if (!hoTen && tok.length >= 3) {
          hoTen = tok;
        }
      });
      if (mssv && maTrai) {
        records.push({
          'MSSV': mssv,
          'Mã trại': maTrai,
          'Size áo': sizeAo || 'L',
          'Họ và tên': hoTen,
          'Giới tính': gt,
          'Số điện thoại': sdt
        });
      }
    });
  }
  var res = mergePreRegRecordsIntoDb(records, overwrite);
  if (res.added === 0 && res.updated === 0) {
    showToast('Không tìm thấy dòng hợp lệ (cần có tối thiểu MSSV và Mã trại TT01..TT15)!', 'error');
    return;
  }
  document.getElementById('txtPreRegPaste').value = '';
  switchStudentsSub('reg');
  showToast("\u0110\xE3 \u0111\u1ED3ng b\u1ED9 danh s\xE1ch d\xE1n nhanh: B\u1ED5 sung m\u1EDBi ".concat(res.added, " Tr\u1EA1i sinh, c\u1EADp nh\u1EADt ").concat(res.updated, " Tr\u1EA1i sinh!"));
}
var ADMIN_REG_MODE = 'single';
function openAdminRegisterCamperModal() {
  var prefillMssv = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : '';
  var prefillCamp = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : '';
  if (!isAdminUser()) {
    showToast('Chỉ Admin mới có quyền thêm mới hoặc đổi trại cho Trại sinh!', 'error');
    return;
  }
  var perms = getUserPerms();
  if (!perms.manage_students && !perms.manage_camps && !isScopedStaff()) {
    showToast('Tài khoản của bạn không có quyền đăng ký Trại sinh!', 'error');
    return;
  }
  var allowedCamps = isScopedStaff() ? DB.camps.filter(function (c) {
    return c.MaTrai === APP.user.maTrai;
  }) : DB.camps;
  var defaultCamp = prefillCamp && allowedCamps.some(function (c) {
    return c.MaTrai === prefillCamp;
  }) ? prefillCamp : allowedCamps[0] ? allowedCamps[0].MaTrai : 'TT01';
  var sizes = getShirtSizes();
  openModal('Admin Đăng ký Trại sinh & Phân bổ Tiểu trại (theo MSSV từ DataSinhVien)', "<div class=\"space-y-3.5 text-xs\">\n      <div class=\"grid grid-cols-2 gap-1.5 bg-stone-100 p-1 rounded-xl font-bold\">\n        <button type=\"button\" id=\"btnAdmRegTabSingle\" onclick=\"switchAdminRegMode('single')\" class=\"py-2 rounded-lg bg-red-700 text-white\">1. \u0110\u0103ng k\xFD theo MSSV / Ch\u1ECDn t\u1EEB DS<\/button>\n        <button type=\"button\" id=\"btnAdmRegTabBatch\" onclick=\"switchAdminRegMode('batch')\" class=\"py-2 rounded-lg text-stone-600\">2. \u0110\u0103ng k\xFD nhanh nhi\u1EC1u MSSV c\xF9ng l\xFAc<\/button>\n      <\/div>\n\n      \n      <div id=\"admRegSinglePane\" class=\"space-y-3\">\n        <div>\n          <label class=\"block font-extrabold text-red-900 mb-1\">Nh\u1EADp MSSV (h\u1EC7 th\u1ED1ng t\u1EF1 \u0111\u1ED9ng l\u1EA5y \u0111\u1EA7y \u0111\u1EE7 h\u1ED3 s\u01A1 t\u1EEB DataSinhVien)<\/label>\n          <input type=\"text\" id=\"admRegMssvInput\" value=\"".concat(esc(prefillMssv || ''), "\" oninput=\"renderAdminRegLookupState()\" placeholder=\"Nh\u1EADp MSSV (VD: 4901104023 ho\u1EB7c 49.01.104.023) ho\u1EB7c g\xF5 t\xEAn sinh vi\xEAn...\" class=\"w-full border-2 border-red-400 rounded-xl px-3.5 py-2 text-sm font-bold focus:outline-none\">\n        <\/div>\n\n        <div id=\"admRegProfilePreview\"><\/div>\n\n        <div>\n          <div class=\"text-[11px] font-bold text-stone-500 mb-1\">Danh s\xE1ch g\u1EE3i \xFD t\u1EEB DataSinhVien (\u01B0u ti\xEAn SV ch\u01B0a \u0111\u0103ng k\xFD tr\u1EA1i \u2014 b\u1EA5m \u0111\u1EC3 ch\u1ECDn):<\/div>\n          <div id=\"admRegSuggestBox\" class=\"max-h-36 overflow-y-auto border border-stone-200 rounded-xl divide-y divide-stone-100 bg-white\"><\/div>\n        <\/div>\n      <\/div>\n\n      \n      <div id=\"admRegBatchPane\" class=\"hidden space-y-2.5\">\n        <label class=\"block font-extrabold text-red-900\">D\xE1n danh s\xE1ch MSSV c\u1EA7n \u0111\u0103ng k\xFD v\xE0o c\xF9ng 1 Ti\u1EC3u tr\u1EA1i (m\u1ED7i d\xF2ng 1 MSSV ho\u1EB7c ng\u0103n c\xE1ch b\u1EB1ng d\u1EA5u ph\u1EA9y)<\/label>\n        <textarea id=\"admRegBatchText\" rows=\"5\" oninput=\"renderAdminBatchPreview()\" placeholder=\"49.01.104.023&#10;50.01.901.022&#10;5001701024\" class=\"w-full border border-stone-300 rounded-xl p-3 font-mono text-xs\"><\/textarea>\n        <div id=\"admRegBatchPreview\" class=\"p-2.5 rounded-xl bg-stone-50 border border-stone-200 text-[11px]\"><\/div>\n      <\/div>\n\n      \n      <div class=\"p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2.5\">\n        <div class=\"grid grid-cols-1 sm:grid-cols-3 gap-2.5\">\n          <div class=\"sm:col-span-2\">\n            <label class=\"block font-bold text-slate-800 mb-1\">Ch\u1ECDn Ti\u1EC3u tr\u1EA1i tham gia<\/label>\n            <select id=\"admRegCampSelect\" onchange=\"renderAdminRegLookupState()\" class=\"w-full border border-stone-300 rounded-xl px-3 py-2 font-bold text-red-800 bg-white\"><\/select>\n          <\/div>\n          <div>\n            <label class=\"block font-bold text-slate-800 mb-1\">\u0110\u0103ng k\xFD Size \xE1o<\/label>\n            <div class=\"px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-950\">Tr\u1EA1i sinh t\u1EF1 \u0110K t\u1EA1i m\u1EE5c <b>\u0110\u0103ng k\xFD size \xE1o<\/b><\/div>\n          <\/div>\n        <\/div>\n\n        <div class=\"flex items-center justify-between gap-3 flex-wrap pt-1 text-[11px]\">\n          <label class=\"inline-flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700\">\n            <input type=\"checkbox\" id=\"admRegOverrideQuota\" class=\"w-4 h-4 accent-red-700 rounded\">\n            <span>Cho ph\xE9p Admin x\u1EBFp v\u01B0\u1EE3t ch\u1EC9 ti\xEAu Nam/N\u1EEF n\u1EBFu tr\u1EA1i \u0111\u1EA7y<\/span>\n          <\/label>\n          <label class=\"inline-flex items-center gap-1.5 cursor-pointer font-semibold text-blue-800\">\n            <input type=\"checkbox\" id=\"admRegSendConfirmMail\" checked class=\"w-4 h-4 accent-blue-600 rounded\">\n            <span>G\u1EEDi lu\xF4n Email x\xE1c nh\u1EADn & Link nh\xF3m Zalo ti\u1EC3u tr\u1EA1i<\/span>\n          <\/label>\n        <\/div>\n      <\/div>\n    <\/div>"), "<button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-bold\">\u0110\xF3ng<\/button>\n     <button type=\"button\" id=\"btnSubmitAdmReg\" onclick=\"submitAdminRegisterCamper()\" class=\"px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold\">X\xE1c nh\u1EADn \u0110\u0103ng k\xFD Tr\u1EA1i sinh<\/button>", 'max-w-2xl');
  ADMIN_REG_MODE = 'single';
  populateAdminRegCampOptions(defaultCamp);
  renderAdminRegLookupState();
  var inp = document.getElementById('admRegMssvInput');
  if (inp && !prefillMssv) setTimeout(function () {
    return inp.focus();
  }, 60);
}
function populateAdminRegCampOptions(selectedCamp) {
  var sel = document.getElementById('admRegCampSelect');
  if (!sel) return;
  var stats = getCampStatsMap();
  var allowedCamps = isScopedStaff() ? DB.camps.filter(function (c) {
    return c.MaTrai === APP.user.maTrai;
  }) : DB.camps;
  var curVal = selectedCamp || sel.value;
  sel.innerHTML = allowedCamps.map(function (c) {
    var st = stats[c.MaTrai] || {
      nam: 0,
      nu: 0,
      total: 0
    };
    return "<option value=\"".concat(c.MaTrai, "\" ").concat(c.MaTrai === curVal ? 'selected' : '', ">").concat(esc(c.TenTrai), " (Nam ").concat(st.nam, "/").concat(c.MaxNam, " \u2022 N\u1EEF ").concat(st.nu, "/").concat(c.MaxNu, ")<\/option>");
  }).join('');
}
function switchAdminRegMode(mode) {
  ADMIN_REG_MODE = mode;
  var isSingle = mode === 'single';
  document.getElementById('admRegSinglePane').classList.toggle('hidden', !isSingle);
  document.getElementById('admRegBatchPane').classList.toggle('hidden', isSingle);
  document.getElementById('btnAdmRegTabSingle').className = 'py-2 rounded-lg ' + (isSingle ? 'bg-red-700 text-white' : 'text-stone-600');
  document.getElementById('btnAdmRegTabBatch').className = 'py-2 rounded-lg ' + (!isSingle ? 'bg-red-700 text-white' : 'text-stone-600');
  if (!isSingle) renderAdminBatchPreview();
}
function pickAdminRegSuggestion(mssv) {
  var inp = document.getElementById('admRegMssvInput');
  if (inp) {
    inp.value = mssv;
    renderAdminRegLookupState();
  }
}
function renderAdminRegLookupState() {
  var inp = document.getElementById('admRegMssvInput');
  var preview = document.getElementById('admRegProfilePreview');
  var suggestBox = document.getElementById('admRegSuggestBox');
  if (!inp || !preview || !suggestBox) return;
  var raw = inp.value.trim();
  var sv = findStudentInMasterByMssvOrRaw(raw);
  var regMap = {};
  DB.regs.forEach(function (r) {
    regMap['M_' + normMssvClient(r.MSSV)] = r;
    regMap['E_' + String(r.Email || '').toLowerCase()] = r;
  });
  if (sv) {
    var existing = regMap['M_' + normMssvClient(sv.MSSV)] || regMap['E_' + String(sv.Email || '').toLowerCase()];
    if (existing) {}
    preview.innerHTML = "<div class=\"p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 space-y-1.5\">\n      <div class=\"flex items-center justify-between gap-2 flex-wrap\">\n        <span class=\"font-extrabold text-xs sm:text-sm\">\u2713 H\u1ED3 s\u01A1 DataSinhVien: ".concat(esc(sv.HoTen), " (").concat(esc(sv.MSSV), ")<\/span>\n        ").concat(existing ? "<span class=\"px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[11px] font-extrabold\">\u0110ang l\xE0 Tr\u1EA1i sinh ".concat(esc(existing.MaTrai), " (L\u01B0u s\u1EBD chuy\u1EC3n tr\u1EA1i / c\u1EADp nh\u1EADt)<\/span>") : "<span class=\"px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-extrabold\">Ch\u01B0a \u0111\u0103ng k\xFD \u2022 S\u1EB5n s\xE0ng th\xE0nh Tr\u1EA1i sinh<\/span>", "\n      <\/div>\n      <div class=\"grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]\">\n        <div><span class=\"text-stone-500\">Gi\u1EDBi t\xEDnh:<\/span> <b>").concat(esc(sv.GioiTinh), "<\/b><\/div>\n        <div><span class=\"text-stone-500\">Ph\xF2ng KTX:<\/span> <b>").concat(esc(sv.PhongO || '-'), "<\/b><\/div>\n        <div><span class=\"text-stone-500\">S\u0110T:<\/span> <b>").concat(esc(sv.SDT || '-'), "<\/b><\/div>\n        <div><span class=\"text-stone-500\">Ng\xE0y sinh:<\/span> <b>").concat(esc(sv.NgaySinh || '-'), "<\/b><\/div>\n      <\/div>\n      <div class=\"text-[11px] text-stone-700\">Khoa / Ng\xE0nh: <b>").concat(esc(sv.NganhHoc || sv.Khoa || '-'), "<\/b> ").concat(sv.Lop ? "\u2022 L\u1EDBp: <b>".concat(esc(sv.Lop), "<\/b>") : '', " \u2022 Email: <b>").concat(esc(sv.Email), "<\/b><\/div>\n    <\/div>");
  } else if (raw) {
    preview.innerHTML = "<div class=\"p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs\">\u0110ang t\xECm MSSV / t\xEAn <b>\"".concat(esc(raw), "\"<\/b> trong DataSinhVien... H\xE3y b\u1EA5m ch\u1ECDn sinh vi\xEAn kh\u1EDBp \u1EDF danh s\xE1ch d\u01B0\u1EDBi \u0111\xE2y!<\/div>");
  } else {
    preview.innerHTML = "<div class=\"p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-blue-900 text-xs\">Nh\u1EADp MSSV v\xE0o \xF4 tr\xEAn (c\xF3 d\u1EA5u ch\u1EA5m hay kh\xF4ng \u0111\u1EC1u \u0111\u01B0\u1EE3c) ho\u1EB7c ch\u1ECDn nhanh sinh vi\xEAn ch\u01B0a \u0111\u0103ng k\xFD t\u1EEB danh s\xE1ch <b>DataSinhVien<\/b> b\xEAn d\u01B0\u1EDBi.<\/div>";
  }
  var qLower = raw.toLowerCase();
  var qMssv = normMssvClient(raw);
  var candidates = DB.students.filter(function (s) {
    if (!qLower) return true;
    var hay = "".concat(s.MSSV, " ").concat(normMssvClient(s.MSSV), " ").concat(s.HoTen, " ").concat(s.PhongO, " ").concat(s.NganhHoc, " ").concat(s.SDT || '').toLowerCase();
    return hay.includes(qLower) || qMssv && hay.includes(qMssv.toLowerCase());
  }).sort(function (a, b) {
    var ra = !!(regMap['M_' + normMssvClient(a.MSSV)] || regMap['E_' + a.Email.toLowerCase()]);
    var rb = !!(regMap['M_' + normMssvClient(b.MSSV)] || regMap['E_' + b.Email.toLowerCase()]);
    return Number(ra) - Number(rb);
  }).slice(0, 25);
  suggestBox.innerHTML = candidates.length ? candidates.map(function (s) {
    var ex = regMap['M_' + normMssvClient(s.MSSV)] || regMap['E_' + s.Email.toLowerCase()];
    return "<button type=\"button\" onclick=\"pickAdminRegSuggestion('".concat(esc(s.MSSV), "')\" class=\"w-full text-left px-3 py-2 hover:bg-red-50 flex items-center justify-between gap-2\">\n          <div>\n            <span class=\"font-extrabold text-slate-900\">").concat(esc(s.MSSV), "<\/span> \u2014 <span class=\"font-bold text-slate-800\">").concat(esc(s.HoTen), "<\/span>\n            <span class=\"text-[11px] text-stone-500 ml-1\">(").concat(esc(s.GioiTinh), " \u2022 ").concat(esc(s.PhongO || 'KTX'), " \u2022 ").concat(esc(s.NganhHoc || ''), ")<\/span>\n          <\/div>\n          <span class=\"px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ").concat(ex ? 'bg-stone-100 text-stone-600' : 'bg-emerald-100 text-emerald-800', "\">").concat(ex ? 'Đã ĐK ' + ex.MaTrai : 'Chưa ĐK', "<\/span>\n        <\/button>");
  }).join('') : "<div class=\"p-3 text-center text-stone-400\">Kh\xF4ng t\xECm th\u1EA5y sinh vi\xEAn n\xE0o kh\u1EDBp trong DataSinhVien.<\/div>";
}
function renderAdminBatchPreview() {
  var txt = String((document.getElementById('admRegBatchText') || {}).value || '').trim();
  var box = document.getElementById('admRegBatchPreview');
  if (!box) return;
  if (!txt) {
    box.innerHTML = 'Nhập danh sách MSSV để xem trước số lượng sinh viên khớp trong <b>DataSinhVien<\/b>.';
    return;
  }
  var tokens = txt.split(/[\r\n,;\t]+/).map(function (x) {
    return x.trim();
  }).filter(Boolean);
  var matched = 0,
    missing = [];
  tokens.forEach(function (tk) {
    if (findStudentInMasterByMssvOrRaw(tk)) matched++;else missing.push(tk);
  });
  box.innerHTML = "\u0110\xE3 nh\u1EADn di\u1EC7n <b>".concat(tokens.length, "<\/b> m\xE3: <b class=\"text-emerald-700\">").concat(matched, " sinh vi\xEAn kh\u1EDBp DataSinhVien<\/b>") + (missing.length ? " \u2022 <span class=\"text-red-700 font-semibold\">Ch\u01B0a t\xECm th\u1EA5y (".concat(missing.length, "): ").concat(esc(missing.slice(0, 6).join(', ')), "<\/span>") : ' • Sẵn sàng đăng ký 100%!');
}
function registerOneStudentByAdminCore(sv, maTrai, sizeAo, overrideQuota, sendMail) {
  var camp = DB.camps.find(function (c) {
    return c.MaTrai === maTrai;
  });
  if (!camp) return {
    ok: false,
    reason: 'Không tìm thấy tiểu trại!'
  };
  var existingIdx = DB.regs.findIndex(function (r) {
    return sv.MSSV && normMssvClient(r.MSSV) === normMssvClient(sv.MSSV) || String(r.Email || '').toLowerCase() === String(sv.Email || '').toLowerCase();
  });
  var existing = existingIdx >= 0 ? DB.regs[existingIdx] : null;
  if (!overrideQuota && (!existing || existing.MaTrai !== maTrai)) {
    var stats = getCampStatsMap()[maTrai] || {
      nam: 0,
      nu: 0
    };
    if (sv.GioiTinh === 'Nam' && stats.nam >= camp.MaxNam) {
      return {
        ok: false,
        reason: "".concat(camp.TenTrai, " \u0111\xE3 \u0111\u1EE7 ch\u1EC9 ti\xEAu Nam (").concat(stats.nam, "/").concat(camp.MaxNam, ")! H\xE3y ch\u1ECDn tr\u1EA1i kh\xE1c ho\u1EB7c t\xEDch \"Cho ph\xE9p v\u01B0\u1EE3t ch\u1EC9 ti\xEAu\".")
      };
    }
    if (sv.GioiTinh === 'Nữ' && stats.nu >= camp.MaxNu) {
      return {
        ok: false,
        reason: "".concat(camp.TenTrai, " \u0111\xE3 \u0111\u1EE7 ch\u1EC9 ti\xEAu N\u1EEF (").concat(stats.nu, "/").concat(camp.MaxNu, ")! H\xE3y ch\u1ECDn tr\u1EA1i kh\xE1c ho\u1EB7c t\xEDch \"Cho ph\xE9p v\u01B0\u1EE3t ch\u1EC9 ti\xEAu\".")
      };
    }
  }
  var regRecord = existing ? Object.assign(existing, {
    Email: sv.Email,
    MSSV: sv.MSSV,
    HoTen: sv.HoTen,
    GioiTinh: sv.GioiTinh,
    PhongO: sv.PhongO,
    NganhHoc: sv.NganhHoc,
    MaTrai: maTrai,
    SizeAo: existing.SizeAo || '',
    SDT: sv.SDT || existing.SDT || ''
  }) : {
    Email: sv.Email,
    MSSV: sv.MSSV,
    HoTen: sv.HoTen,
    GioiTinh: sv.GioiTinh,
    PhongO: sv.PhongO,
    NganhHoc: sv.NganhHoc,
    MaTrai: maTrai,
    ThoiGianDK: nowVNStr(),
    TrangThaiMail: 'Chưa gửi',
    ThoiGianGuiMail: '',
    SizeAo: '',
    SoLanDoiTrai: 0,
    SoLanDoiSize: 0,
    SDT: sv.SDT || ''
  };
  if (existingIdx < 0) DB.regs.push(regRecord);
  if (sendMail) sendSimulatedCampEmail(regRecord, !!existing);
  return {
    ok: true,
    wasExisting: !!existing,
    reg: regRecord
  };
}
function submitAdminRegisterCamper() {
  if (!isAdminUser()) {
    showToast('Chỉ Admin mới có quyền thêm mới hoặc đổi trại cho Trại sinh!', 'error');
    return;
  }
  var maTrai = document.getElementById('admRegCampSelect').value;
  var sizeAo = '';
  var overrideQuota = document.getElementById('admRegOverrideQuota').checked;
  var sendMail = document.getElementById('admRegSendConfirmMail').checked;
  if (ADMIN_REG_MODE === 'batch') {
    var txt = String(document.getElementById('admRegBatchText').value || '').trim();
    var tokens = txt.split(/[\r\n,;\t]+/).map(function (x) {
      return x.trim();
    }).filter(Boolean);
    if (!tokens.length) {
      showToast('Vui lòng dán ít nhất 1 MSSV!', 'error');
      return;
    }
    var okCount = 0,
      failMsgs = [];
    tokens.forEach(function (tk) {
      var sv = findStudentInMasterByMssvOrRaw(tk);
      if (!sv) {
        failMsgs.push("".concat(tk, ": kh\xF4ng c\xF3 trong DataSinhVien"));
        return;
      }
      var res = registerOneStudentByAdminCore(sv, maTrai, sizeAo, overrideQuota, sendMail);
      if (res.ok) okCount++;else failMsgs.push("".concat(sv.MSSV, ": ").concat(res.reason));
    });
    persistDb();
    if (okCount > 0) {
      closeModal();
      renderCurrentAndGlobal();
      showToast("\u0110\xE3 \u0111\u0103ng k\xFD th\xE0nh c\xF4ng ".concat(okCount, " Tr\u1EA1i sinh v\xE0o ").concat(maTrai).concat(failMsgs.length ? " (".concat(failMsgs.length, " m\xE3 b\u1ECF qua)") : '', "!"));
    } else {
      showToast(failMsgs[0] || 'Không đăng ký được MSSV nào!', 'error');
    }
    return;
  }
  var raw = document.getElementById('admRegMssvInput').value.trim();
  var sv = findStudentInMasterByMssvOrRaw(raw);
  if (!sv) {
    showToast('Không tìm thấy MSSV này trong DataSinhVien! Hãy kiểm tra lại MSSV hoặc đồng bộ từ sheet Data sv.', 'error');
    return;
  }
  var res = registerOneStudentByAdminCore(sv, maTrai, sizeAo, overrideQuota, sendMail);
  if (!res.ok) {
    showToast(res.reason, 'error');
    return;
  }
  persistDb();
  closeModal();
  renderCurrentAndGlobal();
  showToast("".concat(res.wasExisting ? 'Đã cập nhật tiểu trại cho Trại sinh' : 'Đã đăng ký Trại sinh mới', ": ").concat(sv.HoTen, " (").concat(sv.MSSV, ") \u2192 ").concat(maTrai, "!"));
}
function togglePortalOpen(isOpen) {
  if (!isAdminUser()) {
    showToast('Chỉ Admin mới có quyền đóng/mở cổng đăng ký!', 'error');
    return;
  }
  DB.config.MoDangKy = isOpen ? 'TRUE' : 'FALSE';
  persistDb();
  applyRoleVisibility();
  showToast(isOpen ? 'Đã MỞ cổng cho Sinh viên tự đăng ký thành Trại sinh!' : 'Đã ĐÓNG cổng tự đăng ký!');
}
function saveDeadlines() {
  if (!isAdminUser()) {
    showToast('Chỉ Admin mới có quyền lưu thời hạn đăng ký!', 'error');
    return;
  }
  DB.config.HanDangKyTrai = document.getElementById('inpDeadlineCamp').value;
  DB.config.HanDangKySizeAo = document.getElementById('inpDeadlineSize').value;
  persistDb();
  showToast('Đã lưu thời hạn đăng ký tiểu trại & size áo!');
}
function resendOneEmail(email) {
  if (!isAdminUser()) {
    showToast('Chỉ Admin mới có quyền gửi mail xác nhận cho Trại sinh!', 'error');
    return;
  }
  var reg = DB.regs.find(function (r) {
    return r.Email.toLowerCase() === email.toLowerCase();
  });
  if (!reg) return;
  sendSimulatedCampEmail(reg, true);
  persistDb();
  renderStudentsModule();
  showToast("\u0110\xE3 g\u1EEDi l\u1EA1i Email x\xE1c nh\u1EADn & Link Zalo t\u1EDBi ".concat(reg.Email, "!"));
}
function resendBulkEmails(onlyUnsent) {
  if (!isAdminUser()) {
    showToast('Chỉ Admin mới có quyền gửi mail cho Trại sinh!', 'error');
    return;
  }
  var list = getFilteredRegList().filter(function (r) {
    return !onlyUnsent || r.TrangThaiMail !== 'Đã gửi' && r.TrangThaiMail !== 'Đã gửi lại';
  });
  if (!list.length) {
    showToast('Không có trại sinh nào cần gửi trong bộ lọc này!', 'info');
    return;
  }
  list.forEach(function (r) {
    return sendSimulatedCampEmail(r, true);
  });
  persistDb();
  renderStudentsModule();
  showToast("\u0110\xE3 ph\xE1t h\xE0nh ".concat(list.length, " Email x\xE1c nh\u1EADn k\xE8m Link nh\xF3m Zalo!"));
}
function removeRegByAdmin(email) {
  if (!isAdminUser()) {
    showToast('Chỉ Admin mới có quyền hủy đăng ký Trại sinh!', 'error');
    return;
  }
  askActionConfirm('Hủy đăng ký Trại sinh (Giữ nguyên trong DataSinhVien)', "B\u1EA1n ch\u1EAFc ch\u1EAFn mu\u1ED1n h\u1EE7y t\u01B0 c\xE1ch Tr\u1EA1i sinh c\u1EE7a <b>".concat(esc(email), "<\/b> kh\u1ECFi b\u1EA3ng <b>DangKyTrai<\/b>? (H\u1ED3 s\u01A1 g\u1ED1c c\u1EE7a sinh vi\xEAn trong <b>DataSinhVien<\/b> v\u1EABn \u0111\u01B0\u1EE3c gi\u1EEF nguy\xEAn)."), 'Xác nhận hủy ĐK trại', function () {
    DB.regs = DB.regs.filter(function (r) {
      return r.Email.toLowerCase() !== email.toLowerCase();
    });
    persistDb();
    renderCurrentAndGlobal();
    showToast('Đã hủy đăng ký trại sinh (hồ sơ gốc trong DataSinhVien vẫn giữ nguyên).');
  });
}
function openStudentMasterModal(email) {
  if (!isAdminUser()) {
    showToast('Chỉ Admin mới có quyền chỉnh sửa Kho Sinh viên KTX!', 'error');
    return;
  }
  var s = email ? DB.students.find(function (x) {
    return x.Email.toLowerCase() === email.toLowerCase();
  }) : null;
  openModal(s ? 'Cập nhật Hồ sơ Sinh viên trong DataSinhVien' : 'Bổ sung Sinh viên mới vào DataSinhVien', "<div class=\"space-y-3 text-xs\">\n      <div class=\"grid grid-cols-1 sm:grid-cols-2 gap-2.5\">\n        <div>\n          <label class=\"block font-bold mb-1\">MSSV<\/label>\n          <input type=\"text\" id=\"msMSSV\" value=\"".concat(esc(s ? s.MSSV : ''), "\" placeholder=\"VD: 49.01.104.001\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5 font-bold\">\n        <\/div>\n        <div>\n          <label class=\"block font-bold mb-1\">Email Gmail sinh vi\xEAn<\/label>\n          <input type=\"email\" id=\"msEmail\" value=\"").concat(esc(s ? s.Email : ''), "\" ").concat(s ? 'readonly' : '', " placeholder=\"\u0110\u1EC3 tr\u1ED1ng s\u1EBD t\u1EF1 t\u1EA1o theo MSSV@student.hcmue.edu.vn\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n        <\/div>\n      <\/div>\n      <div class=\"grid grid-cols-1 sm:grid-cols-3 gap-2.5\">\n        <div class=\"sm:col-span-2\">\n          <label class=\"block font-bold mb-1\">H\u1ECD v\xE0 t\xEAn \u0111\u1EA7y \u0111\u1EE7<\/label>\n          <input type=\"text\" id=\"msName\" value=\"").concat(esc(s ? s.HoTen : ''), "\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5 font-semibold\">\n        <\/div>\n        <div>\n          <label class=\"block font-bold mb-1\">Gi\u1EDBi t\xEDnh<\/label>\n          <select id=\"msGT\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n            <option value=\"Nam\" ").concat(!s || s.GioiTinh === 'Nam' ? 'selected' : '', ">Nam<\/option>\n            <option value=\"N\u1EEF\" ").concat(s && s.GioiTinh === 'Nữ' ? 'selected' : '', ">N\u1EEF<\/option>\n          <\/select>\n        <\/div>\n      <\/div>\n      <div class=\"grid grid-cols-1 sm:grid-cols-3 gap-2.5\">\n        <div>\n          <label class=\"block font-bold mb-1\">Ng\xE0y sinh<\/label>\n          <input type=\"text\" id=\"msDob\" value=\"").concat(esc(s ? s.NgaySinh || '' : ''), "\" placeholder=\"15/05/2005\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n        <\/div>\n        <div>\n          <label class=\"block font-bold mb-1\">S\u1ED1 \u0111i\u1EC7n tho\u1EA1i<\/label>\n          <input type=\"text\" id=\"msSdt\" value=\"").concat(esc(s ? s.SDT || '' : ''), "\" placeholder=\"090...\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n        <\/div>\n        <div>\n          <label class=\"block font-bold mb-1\">Ph\xF2ng \u1EDF KTX<\/label>\n          <input type=\"text\" id=\"msRoom\" value=\"").concat(esc(s ? s.PhongO : 'P.201-A'), "\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n        <\/div>\n      <\/div>\n      <div class=\"grid grid-cols-1 sm:grid-cols-3 gap-2.5\">\n        <div>\n          <label class=\"block font-bold mb-1\">L\u1EDBp<\/label>\n          <input type=\"text\" id=\"msLop\" value=\"").concat(esc(s ? s.Lop || '' : ''), "\" placeholder=\"CNTT.A\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n        <\/div>\n        <div>\n          <label class=\"block font-bold mb-1\">Khoa<\/label>\n          <input type=\"text\" id=\"msKhoa\" value=\"").concat(esc(s ? s.Khoa || '' : ''), "\" placeholder=\"C\xF4ng ngh\u1EC7 th\xF4ng tin\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n        <\/div>\n        <div>\n          <label class=\"block font-bold mb-1\">Ng\xE0nh h\u1ECDc<\/label>\n          <input type=\"text\" id=\"msMajor\" value=\"").concat(esc(s ? s.NganhHoc : 'Sư phạm Toán học'), "\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n        <\/div>\n      <\/div>\n    <\/div>"), "<button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-bold\">\u0110\xF3ng<\/button>\n     <button type=\"button\" onclick=\"saveStudentMasterModal()\" class=\"px-4 py-2 rounded-xl bg-red-700 text-white text-xs font-extrabold\">L\u01B0u v\xE0o DataSinhVien<\/button>", 'max-w-xl');
}
function saveStudentMasterModal() {
  if (!isAdminUser()) return;
  var mssv = document.getElementById('msMSSV').value.trim();
  var em = document.getElementById('msEmail').value.trim().toLowerCase();
  var name = document.getElementById('msName').value.trim();
  if (!em && normMssvClient(mssv)) {
    em = normMssvClient(mssv).toLowerCase() + '@student.hcmue.edu.vn';
  }
  if (!em && !mssv || !name) {
    showToast('Vui lòng nhập đầy đủ MSSV (hoặc Email) và Họ tên!', 'error');
    return;
  }
  var obj = {
    Email: em,
    MSSV: mssv,
    HoTen: name,
    GioiTinh: document.getElementById('msGT').value,
    PhongO: document.getElementById('msRoom').value.trim(),
    NganhHoc: document.getElementById('msMajor').value.trim() || document.getElementById('msKhoa').value.trim(),
    NgaySinh: document.getElementById('msDob').value.trim(),
    SDT: document.getElementById('msSdt').value.trim(),
    Lop: document.getElementById('msLop').value.trim(),
    Khoa: document.getElementById('msKhoa').value.trim(),
    LuotDoiTrai: 0,
    LuotDoiSize: 0
  };
  var idx = DB.students.findIndex(function (x) {
    return mssv && normMssvClient(x.MSSV) === normMssvClient(mssv) || em && x.Email.toLowerCase() === em;
  });
  if (idx >= 0) DB.students[idx] = Object.assign(DB.students[idx], obj);else DB.students.push(obj);
  var rIdx = DB.regs.findIndex(function (r) {
    return mssv && normMssvClient(r.MSSV) === normMssvClient(mssv) || em && r.Email.toLowerCase() === em;
  });
  if (rIdx >= 0) {
    Object.assign(DB.regs[rIdx], {
      MSSV: obj.MSSV || DB.regs[rIdx].MSSV,
      HoTen: obj.HoTen,
      GioiTinh: obj.GioiTinh,
      PhongO: obj.PhongO,
      NganhHoc: obj.NganhHoc,
      SDT: obj.SDT
    });
  }
  persistDb();
  closeModal();
  renderCurrentAndGlobal();
  showToast("\u0110\xE3 c\u1EADp nh\u1EADt sinh vi\xEAn ".concat(name, " (").concat(mssv, ") v\xE0o DataSinhVien!"));
}
function openBulkImportModal() {
  if (!isAdminUser()) {
    showToast('Chỉ Admin mới có quyền nhập lô Kho Sinh viên KTX!', 'error');
    return;
  }
  openModal('Nhập lô Sinh viên KTX vào DataSinhVien (Cộng dồn, không xóa SV cũ)', "<div class=\"space-y-2.5 text-xs\">\n      <p class=\"text-stone-600\">D\xE1n danh s\xE1ch sinh vi\xEAn (m\u1ED7i d\xF2ng 1 sinh vi\xEAn, ng\u0103n c\xE1ch b\u1EB1ng d\u1EA5u ph\u1EA9y <code>,<\/code> ho\u1EB7c ph\xEDm <code>Tab<\/code> t\u1EEB Excel) theo th\u1EE9 t\u1EF1: <b>Email, MSSV, H\u1ECD t\xEAn, Gi\u1EDBi t\xEDnh, Ph\xF2ng \u1EDF, Ng\xE0nh h\u1ECDc, S\u0110T, Ng\xE0y sinh<\/b><\/p>\n      <textarea id=\"txtBulkStudents\" rows=\"7\" class=\"w-full border border-stone-300 rounded-xl p-3 font-mono text-[11px]\" placeholder=\"5001104099@student.hcmue.edu.vn, 50.01.104.099, Nguy\u1EC5n V\u0103n An, Nam, P.108-A, C\xF4ng ngh\u1EC7 th\xF4ng tin, 0909123456, 12/08/2006\"><\/textarea>\n    <\/div>", "<button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-bold\">H\u1EE7y<\/button>\n     <button type=\"button\" onclick=\"processBulkStudentsImport()\" class=\"px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-extrabold\">B\u1ED5 sung v\xE0o DataSinhVien<\/button>");
}
function processBulkStudentsImport() {
  if (!isAdminUser()) return;
  var raw = document.getElementById('txtBulkStudents').value.trim();
  if (!raw) return;
  var added = 0,
    updated = 0;
  raw.split(/\r?\n/).forEach(function (line) {
    var parts = line.includes('\t') ? line.split('\t') : line.split(',');
    if (parts.length < 2) return;
    var em = String(parts[0] || '').trim().toLowerCase();
    var mssv = String(parts[1] || '').trim();
    var hoTen = String(parts[2] || '').trim();
    if (em && !em.includes('@') && /\d{4,}/.test(em)) {
      hoTen = mssv;
      mssv = parts[0].trim();
      em = normMssvClient(mssv).toLowerCase() + '@student.hcmue.edu.vn';
    }
    if (!em && normMssvClient(mssv)) {
      em = normMssvClient(mssv).toLowerCase() + '@student.hcmue.edu.vn';
    }
    if (!em && !mssv) return;
    var rec = {
      Email: em,
      MSSV: mssv,
      HoTen: hoTen || 'Sinh viên ' + mssv,
      GioiTinh: String(parts[3] || 'Nam').trim().toLowerCase().includes('nữ') || String(parts[3] || '').trim().toLowerCase() === 'nu' ? 'Nữ' : 'Nam',
      PhongO: String(parts[4] || 'P.101').trim(),
      NganhHoc: String(parts[5] || 'ĐH Sư phạm TP.HCM').trim(),
      SDT: String(parts[6] || '').trim(),
      NgaySinh: String(parts[7] || '').trim(),
      Lop: String(parts[8] || '').trim(),
      Khoa: String(parts[9] || '').trim(),
      LuotDoiTrai: 0,
      LuotDoiSize: 0
    };
    var idx = DB.students.findIndex(function (x) {
      return mssv && normMssvClient(x.MSSV) === normMssvClient(mssv) || em && x.Email.toLowerCase() === em;
    });
    if (idx >= 0) {
      DB.students[idx] = Object.assign(DB.students[idx], rec);
      updated++;
    } else {
      DB.students.push(rec);
      added++;
    }
  });
  persistDb();
  closeModal();
  renderCurrentAndGlobal();
  showToast("\u0110\xE3 b\u1ED5 sung ".concat(added, " SV m\u1EDBi v\xE0 c\u1EADp nh\u1EADt ").concat(updated, " SV v\xE0o DataSinhVien (gi\u1EEF nguy\xEAn to\xE0n b\u1ED9 SV c\u0169)!"));
}
function renderBudgetAndTasks() {
  var allowViewBudget = canViewBtcBudget();
  var canEditBudget = allowViewBudget && getUserPerms().edit_budget;
  var canTasks = getUserPerms().manage_tasks;
  document.getElementById('btnAddBudgetItem').classList.toggle('hidden', !canEditBudget);
  document.getElementById('btnAddTaskItem').classList.toggle('hidden', !canTasks);
  if (!allowViewBudget) {
    var bw = document.getElementById('budgetSectionWrap');
    if (bw) bw.classList.add('hidden');
    var tbB = document.getElementById('tbodyBudget');
    var tfB = document.getElementById('tfootBudget');
    var spB = document.getElementById('budgetSummaryPills');
    if (tbB) tbB.innerHTML = '';
    if (tfB) tfB.innerHTML = '';
    if (spB) spB.innerHTML = '';
  } else {
    var sumDT = 0,
      sumTC = 0;
    var groupTotals = {};
    document.getElementById('tbodyBudget').innerHTML = DB.kinhPhi.map(function (x, i) {
      var dt = Number(x.DuTru) || 0,
        tc = Number(x.ThucChi) || 0;
      sumDT += dt;
      sumTC += tc;
      var gName = String(x.Nhom || 'Khác').split('.')[0];
      groupTotals[gName] = (groupTotals[gName] || 0) + dt;
      return "<tr class=\"hover:bg-stone-50\">\n      <td class=\"py-2.5 px-2.5 text-center\">".concat(i + 1, "<\/td>\n      <td class=\"py-2.5 px-2.5\">\n        <span class=\"px-1.5 py-0.5 rounded bg-stone-100 border text-[10px] font-bold mr-1\">").concat(esc(gName), "<\/span>\n        <span class=\"font-semibold text-slate-800\">").concat(esc(x.NoiDung), "<\/span>\n        ").concat(x.GhiChu ? "<div class=\"text-[11px] text-stone-400\">".concat(esc(x.GhiChu), "<\/div>") : '', "\n      <\/td>\n      <td class=\"py-2.5 px-2 text-center\">").concat(esc(x.DVT), "<\/td>\n      <td class=\"py-2.5 px-2 text-center\">").concat(x.SoLuong, "<\/td>\n      <td class=\"py-2.5 px-2.5 text-right font-bold\">").concat(fmtMoney(dt), "<\/td>\n      <td class=\"py-2.5 px-2.5 text-right font-bold text-blue-700\">").concat(fmtMoney(tc), "<\/td>\n      <td class=\"py-2.5 px-2.5 text-right font-semibold ").concat(dt - tc < 0 ? 'text-red-700' : 'text-emerald-700', "\">").concat(fmtMoney(dt - tc), "<\/td>\n      <td class=\"py-2.5 px-2 text-center\">").concat(canEditBudget ? "<button type=\"button\" onclick=\"openBudgetModal('".concat(x.ID, "')\" class=\"text-blue-700 font-bold hover:underline\">S\u1EEDa<\/button>") : '-', "<\/td>\n    <\/tr>");
    }).join('');
    document.getElementById('tfootBudget').innerHTML = "<tr>\n    <td colspan=\"4\" class=\"py-3 px-3 text-right\">T\u1ED4NG C\u1ED8NG NG\xC2N S\xC1CH (VN\u0110):<\/td>\n    <td class=\"py-3 px-2.5 text-right text-red-700\">".concat(fmtMoney(sumDT), "<\/td>\n    <td class=\"py-3 px-2.5 text-right text-blue-700\">").concat(fmtMoney(sumTC), "<\/td>\n    <td class=\"py-3 px-2.5 text-right text-emerald-700\">").concat(fmtMoney(sumDT - sumTC), "<\/td>\n    <td><\/td>\n  <\/tr>");
    document.getElementById('budgetSummaryPills').innerHTML = "\n    <div class=\"flex justify-between\"><span>T\u1ED5ng d\u1EF1 tr\xF9 ph\xEA duy\u1EC7t:<\/span><b class=\"text-red-700\">".concat(fmtMoney(sumDT), " \u0111<\/b><\/div>\n    <div class=\"flex justify-between\"><span>\u0110\xE3 gi\u1EA3i ng\xE2n th\u1EF1c t\u1EBF:<\/span><b class=\"text-blue-700\">").concat(fmtMoney(sumTC), " \u0111 (").concat(sumDT ? Math.round(sumTC / sumDT * 100) : 0, "%)<\/b><\/div>\n    <div class=\"flex justify-between\"><span>S\u1ED1 d\u01B0 d\u1EF1 tr\xF9 c\xF2n l\u1EA1i:<\/span><b class=\"text-emerald-700\">").concat(fmtMoney(sumDT - sumTC), " \u0111<\/b><\/div>\n  ");
    if (typeof Chart !== 'undefined') {
      var ctx = document.getElementById('chartBudget');
      if (ctx) {
        if (APP.charts.budget) APP.charts.budget.destroy();
        APP.charts.budget = new Chart(ctx, {
          type: 'doughnut',
          data: {
            labels: ['Nhóm I (CSVC)', 'Nhóm II (15 Trại)', 'Nhóm III (Giải thưởng)', 'Nhóm IV (Hậu cần)', 'Nhóm V (Dự phòng)'],
            datasets: [{
              data: [groupTotals['I'] || 0, groupTotals['II'] || 0, groupTotals['III'] || 0, groupTotals['IV'] || 0, groupTotals['V'] || 0],
              backgroundColor: ['#dc2626', '#f59e0b', '#2563eb', '#16a34a', '#64748b']
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: {
                position: 'bottom',
                labels: {
                  boxWidth: 11,
                  font: {
                    size: 10
                  }
                }
              }
            }
          }
        });
      }
    }
  }
  document.getElementById('tbodyTasks').innerHTML = DB.phanCong.map(function (t, i) {
    return "\n    <tr class=\"hover:bg-stone-50\">\n      <td data-label=\"STT\" class=\"py-2.5 px-3 text-center\">".concat(i + 1, "<\/td>\n      <td data-label=\"Tiểu ban\" class=\"py-2.5 px-3 font-extrabold text-slate-800\">").concat(esc(t.TieuBan), "<\/td>\n      <td data-label=\"Đầu mối\" class=\"py-2.5 px-3 font-medium\">").concat(esc(t.DauMoi), "<\/td>\n      <td data-label=\"Nhiệm vụ\" class=\"py-2.5 px-3 text-stone-600\">").concat(esc(t.NhiemVu), "<\/td>\n      <td data-label=\"Thời hạn\" class=\"py-2.5 px-3 whitespace-nowrap\"><span class=\"px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 font-semibold\">").concat(esc(t.ThoiHan), "<\/span><\/td>\n      <td data-label=\"Tiến độ hoàn thành\" class=\"py-2.5 px-3 mob-full-row\">\n        <div class=\"flex items-center gap-2 w-full\">\n          <input type=\"range\" min=\"0\" max=\"100\" step=\"5\" value=\"").concat(t.TienDo, "\" ").concat(canTasks ? '' : 'disabled', " onchange=\"updateTaskPercent('").concat(t.ID, "', this.value)\" class=\"flex-1 accent-red-700 cursor-pointer h-2\">\n          <span class=\"px-2 py-0.5 rounded-full text-[11px] font-extrabold ").concat(t.TienDo >= 80 ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800', "\">").concat(t.TienDo, "%<\/span>\n        <\/div>\n      <\/td>\n    <\/tr>\n  ");
  }).join('');
}
function updateTaskPercent(id, val) {
  var t = DB.phanCong.find(function (x) {
    return x.ID === id;
  });
  if (!t) return;
  t.TienDo = Number(val) || 0;
  persistDb();
  renderCurrentAndGlobal();
  showToast("\u0110\xE3 c\u1EADp nh\u1EADt ti\u1EBFn \u0111\u1ED9 \"".concat(t.TieuBan, "\" \u2192 ").concat(t.TienDo, "%"));
}
function openBudgetModal(id) {
  var item = id ? DB.kinhPhi.find(function (x) {
    return x.ID === id;
  }) : null;
  openModal(item ? 'Cập nhật Khoản chi Kinh phí' : 'Thêm Khoản chi Kinh phí', "<div class=\"space-y-3 text-xs\">\n      <div>\n        <label class=\"block font-bold mb-1\">Nh\xF3m h\u1EA1ng m\u1EE5c<\/label>\n        <select id=\"bdNhom\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n          ".concat(['I. CSVC, Trang trí & Kỹ thuật', 'II. Vật tư & Hỗ trợ 15 tiểu trại', 'III. Cơ cấu giải thưởng', 'IV. Bồi dưỡng & Hậu cần', 'V. Dự phòng phí (5%)'].map(function (g) {
    return "<option ".concat(item && item.Nhom === g ? 'selected' : '', ">").concat(g, "<\/option>");
  }).join(''), "\n        <\/select>\n      <\/div>\n      <div>\n        <label class=\"block font-bold mb-1\">N\u1ED9i dung chi<\/label>\n        <input type=\"text\" id=\"bdNoiDung\" value=\"").concat(esc(item ? item.NoiDung : ''), "\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\">\n      <\/div>\n      <div class=\"grid grid-cols-3 gap-2\">\n        <div><label class=\"block font-bold mb-1\">\u0110VT<\/label><input type=\"text\" id=\"bdDVT\" value=\"").concat(esc(item ? item.DVT : 'Gói'), "\" class=\"w-full border border-stone-300 rounded-xl px-2.5 py-1.5\"><\/div>\n        <div><label class=\"block font-bold mb-1\">S\u1ED1 l\u01B0\u1EE3ng<\/label><input type=\"number\" id=\"bdSL\" value=\"").concat(item ? item.SoLuong : 1, "\" class=\"w-full border border-stone-300 rounded-xl px-2.5 py-1.5\"><\/div>\n        <div><label class=\"block font-bold mb-1\">\u0110\u01A1n gi\xE1<\/label><input type=\"number\" id=\"bdDonGia\" value=\"").concat(item ? item.DonGia : 0, "\" class=\"w-full border border-stone-300 rounded-xl px-2.5 py-1.5\"><\/div>\n      <\/div>\n      <div class=\"grid grid-cols-2 gap-2\">\n        <div><label class=\"block font-bold mb-1\">D\u1EF1 tr\xF9 (VN\u0110)<\/label><input type=\"number\" id=\"bdDuTru\" value=\"").concat(item ? item.DuTru : 0, "\" class=\"w-full border border-stone-300 rounded-xl px-2.5 py-1.5 font-bold\"><\/div>\n        <div><label class=\"block font-bold mb-1\">Th\u1EF1c chi (VN\u0110)<\/label><input type=\"number\" id=\"bdThucChi\" value=\"").concat(item ? item.ThucChi : 0, "\" class=\"w-full border border-stone-300 rounded-xl px-2.5 py-1.5 font-bold text-blue-700\"><\/div>\n      <\/div>\n      <div><label class=\"block font-bold mb-1\">Ghi ch\xFA<\/label><input type=\"text\" id=\"bdGhiChu\" value=\"").concat(esc(item ? item.GhiChu : ''), "\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\"><\/div>\n    <\/div>"), "<button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-bold\">H\u1EE7y<\/button>\n     <button type=\"button\" onclick=\"saveBudgetModal('".concat(item ? item.ID : '', "')\" class=\"px-4 py-2 rounded-xl bg-red-700 text-white text-xs font-extrabold\">L\u01B0u kho\u1EA3n chi<\/button>"));
}
function saveBudgetModal(id) {
  var sl = Number(document.getElementById('bdSL').value) || 1;
  var dg = Number(document.getElementById('bdDonGia').value) || 0;
  var dt = Number(document.getElementById('bdDuTru').value) || sl * dg;
  var tc = Number(document.getElementById('bdThucChi').value) || 0;
  var obj = {
    ID: id || 'KP' + Date.now(),
    Nhom: document.getElementById('bdNhom').value,
    NoiDung: document.getElementById('bdNoiDung').value.trim(),
    DVT: document.getElementById('bdDVT').value.trim(),
    SoLuong: sl,
    DonGia: dg,
    DuTru: dt,
    ThucChi: tc,
    GhiChu: document.getElementById('bdGhiChu').value.trim()
  };
  if (!obj.NoiDung) {
    showToast('Vui lòng nhập nội dung chi!', 'error');
    return;
  }
  var idx = DB.kinhPhi.findIndex(function (x) {
    return x.ID === id;
  });
  if (idx >= 0) DB.kinhPhi[idx] = obj;else DB.kinhPhi.push(obj);
  persistDb();
  closeModal();
  renderBudgetAndTasks();
  showToast('Đã lưu khoản chi kinh phí!');
}
function openTaskModal() {
  openModal('Thêm Hạng mục Phân công BTC', "<div class=\"space-y-3 text-xs\">\n      <div><label class=\"block font-bold mb-1\">T\xEAn Ti\u1EC3u ban<\/label><input type=\"text\" id=\"tkBan\" placeholder=\"VD: Ti\u1EC3u ban Truy\u1EC1n th\xF4ng\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\"><\/div>\n      <div><label class=\"block font-bold mb-1\">\u0110\u1EA7u m\u1ED1i ph\u1EE5 tr\xE1ch<\/label><input type=\"text\" id=\"tkDauMoi\" placeholder=\"CLB Truy\u1EC1n th\xF4ng KTX\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\"><\/div>\n      <div><label class=\"block font-bold mb-1\">Nhi\u1EC7m v\u1EE5 chi ti\u1EBFt<\/label><input type=\"text\" id=\"tkNhiemVu\" placeholder=\"Ch\u1EE5p \u1EA3nh, d\u1EF1ng clip recap \u0111\xEAm h\u1ED9i...\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\"><\/div>\n      <div><label class=\"block font-bold mb-1\">Th\u1EDDi h\u1EA1n<\/label><input type=\"text\" id=\"tkHan\" value=\"30-31/12\" class=\"w-full border border-stone-300 rounded-xl px-3 py-1.5\"><\/div>\n    <\/div>", "<button type=\"button\" onclick=\"closeModal()\" class=\"px-4 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-bold\">H\u1EE7y<\/button>\n     <button type=\"button\" onclick=\"saveNewTaskModal()\" class=\"px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-extrabold\">Th\xEAm ph\xE2n c\xF4ng<\/button>");
}
function saveNewTaskModal() {
  var ban = document.getElementById('tkBan').value.trim();
  if (!ban) return;
  DB.phanCong.push({
    ID: 'PC' + Date.now(),
    TieuBan: ban,
    DauMoi: document.getElementById('tkDauMoi').value.trim(),
    NhiemVu: document.getElementById('tkNhiemVu').value.trim(),
    ThoiHan: document.getElementById('tkHan').value.trim(),
    TienDo: 20
  });
  persistDb();
  closeModal();
  renderBudgetAndTasks();
  showToast('Đã thêm hạng mục phân công mới!');
}
function buildNd30Header(subOrg) {
  return "<table style=\"width:100%; border:none; margin-bottom:12px;\">\n    <tr>\n      <td style=\"width:45%; text-align:center; vertical-align:top; border:none;\">\n        <div>TR\u01AF\u1EDCNG \u0110\u1EA0I H\u1ECCC S\u01AF PH\u1EA0M<br>TH\xC0NH PH\u1ED0 H\u1ED2 CH\xCD MINH<\/div>\n        <div style=\"font-weight:bold;\">".concat(esc(subOrg || 'KÝ TÚC XÁ'), "<\/div>\n        <div>\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500<\/div>\n        <div style=\"font-size:11.5pt;\">").concat(esc(DB.config.SoKeHoach || 'Số:    /KH-KTX'), "<\/div>\n      <\/td>\n      <td style=\"width:55%; text-align:center; vertical-align:top; border:none;\">\n        <div style=\"font-weight:bold;\">C\u1ED8NG H\xD2A X\xC3 H\u1ED8I CH\u1EE6 NGH\u0128A VI\u1EC6T NAM<\/div>\n        <div style=\"font-weight:bold;\">\u0110\u1ED9c l\u1EADp - T\u1EF1 do - H\u1EA1nh ph\xFAc<\/div>\n        <div>\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500<\/div>\n        <div style=\"font-style:italic; font-size:11.5pt;\">").concat(esc(DB.config.NgayKy), "<\/div>\n      <\/td>\n    <\/tr>\n  <\/table>");
}
function buildCertificateHtml(recipientName, unitLine, titleAward) {
  return "<div style=\"border: 4px double #991b1b; padding: 32px; text-align:center; min-height:520px;\">\n    <div style=\"font-weight:bold; font-size:12.5pt;\">C\u1ED8NG H\xD2A X\xC3 H\u1ED8I CH\u1EE6 NGH\u0128A VI\u1EC6T NAM<\/div>\n    <div style=\"font-weight:bold; font-size:12pt;\">\u0110\u1ED9c l\u1EADp - T\u1EF1 do - H\u1EA1nh ph\xFAc<\/div>\n    <div>\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500<\/div>\n    <div style=\"margin-top:16px; font-weight:bold; color:#991b1b; font-size:13pt;\">GI\xC1M \u0110\u1ED0C K\xDD T\xDAC X\xC1 TR\u01AF\u1EDCNG \u0110\u1EA0I H\u1ECCC S\u01AF PH\u1EA0M TP. H\u1ED2 CH\xCD MINH<\/div>\n    <div style=\"font-size:22pt; font-weight:bold; color:#b91c1c; margin:18px 0 8px; letter-spacing:1px;\">GI\u1EA4Y CH\u1EE8NG NH\u1EACN<\/div>\n    <div style=\"font-size:13pt;\">Trao t\u1EB7ng cho:<\/div>\n    <div style=\"font-size:18pt; font-weight:bold; margin:8px 0; color:#1e293b;\">".concat(esc(recipientName), "<\/div>\n    <div style=\"font-size:12.5pt; margin-bottom:12px;\">\u0110\u01A1n v\u1ECB: <b>").concat(esc(unitLine), "<\/b><\/div>\n    <div style=\"font-size:13.5pt;\">\u0110\xE3 \u0111\u1EA1t danh hi\u1EC7u / th\xE0nh t\xEDch: <b style=\"color:#b91c1c;\">").concat(esc(titleAward.toUpperCase()), "<\/b><\/div>\n    <div style=\"font-size:12.5pt; margin-top:6px;\">T\u1EA1i <b>").concat(esc(DB.config.TenHoiTrai), "<\/b> (").concat(esc(DB.config.NgayToChuc), ")<\/div>\n    <table style=\"width:100%; margin-top:36px; border:none;\">\n      <tr>\n        <td style=\"width:50%; border:none;\"><\/td>\n        <td style=\"width:50%; text-align:center; border:none;\">\n          <i>").concat(esc(DB.config.NgayKy), "<\/i><br>\n          <b>").concat(esc(DB.config.GiamDocKTX), "<\/b><br><br><br><br>\n          <i>(K\xFD t\xEAn v\xE0 \u0111\xF3ng d\u1EA5u)<\/i>\n        <\/td>\n      <\/tr>\n    <\/table>\n  <\/div>");
}
function previewNd30Doc(docType) {
  if (!canUseOrgPrint()) {
    return;
  }
  if (docType === 'kinhphi' && !canViewBtcBudget()) {
    showToast('Bảng Dự trù & Quyết toán Kinh phí chỉ dành cho Admin và Thường trực BTC!', 'error');
    docType = 'kehoach';
  }
  APP.currentNd30Doc = docType;
  var stats = getCampStatsMap();
  var ranks = computeAllRankings();
  var html = '';
  if (docType === 'kehoach') {
    var s30 = DB.lichTrinh.filter(function (x) {
      return x.Ngay.includes('30/12');
    });
    var s31 = DB.lichTrinh.filter(function (x) {
      return x.Ngay.includes('31/12') || x.Ngay.includes('01/01');
    });
    html = buildNd30Header('KÝ TÚC XÁ') + "\n      <div style=\"text-align:center; font-weight:bold; font-size:14pt; margin-top:10px;\">K\u1EBE HO\u1EA0CH<\/div>\n      <div style=\"text-align:center; font-weight:bold; font-size:13pt;\">T\u1ED5 ch\u1EE9c ".concat(esc(DB.config.TenHoiTrai), "<\/div>\n      <div style=\"text-align:center; margin-bottom:10px;\">\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500<\/div>\n      <p style=\"text-indent:1cm; text-align:justify;\">").concat(esc(DB.config.MoTaNoiDung), "<\/p>\n      <p><b>I. TH\u1EDCI GIAN, \u0110\u1ECAA \u0110I\u1EC2M & QUY M\xD4<\/b><\/p>\n      <p style=\"text-indent:1cm;\">1. Th\u1EDDi gian: ").concat(esc(DB.config.NgayToChuc), ".<\/p>\n      <p style=\"text-indent:1cm;\">2. \u0110\u1ECBa \u0111i\u1EC3m: ").concat(esc(DB.config.DiaDiem), ".<\/p>\n      <p style=\"text-indent:1cm;\">3. Quy m\xF4: 15 Ti\u1EC3u tr\u1EA1i (14 Ti\u1EC3u tr\u1EA1i sinh vi\xEAn n\u1ED9i tr\xFA K\xFD t\xFAc x\xE1 v\xE0 Ti\u1EC3u tr\u1EA1i 15 \u2013 Tr\u1EA1i C\u1EF1u sinh vi\xEAn).<\/p>\n      <p><b>II. CH\u01AF\u01A0NG TR\xCCNH CHI TI\u1EBET NG\xC0Y 30/12/2026<\/b><\/p>\n      <table class=\"nd30-tbl\" style=\"width:100%; border-collapse:collapse;\">\n        <tr><th style=\"border:1px solid #000; padding:4px;\">Th\u1EDDi gian<\/th><th style=\"border:1px solid #000; padding:4px;\">N\u1ED9i dung<\/th><th style=\"border:1px solid #000; padding:4px;\">Ph\u1EE5 tr\xE1ch<\/th><\/tr>\n        ").concat(s30.map(function (x) {
      return "<tr><td style=\"border:1px solid #000; padding:4px; text-align:center;\">".concat(esc(x.ThoiGian), "<\/td><td style=\"border:1px solid #000; padding:4px;\">").concat(esc(x.NoiDung), "<\/td><td style=\"border:1px solid #000; padding:4px;\">").concat(esc(x.PhuTrach), "<\/td><\/tr>");
    }).join(''), "\n      <\/table>\n      <p style=\"margin-top:10px;\"><b>III. CH\u01AF\u01A0NG TR\xCCNH NG\xC0Y 31/12/2026 & R\u1EA0NG S\xC1NG 01/01/2027<\/b><\/p>\n      <table class=\"nd30-tbl\" style=\"width:100%; border-collapse:collapse;\">\n        <tr><th style=\"border:1px solid #000; padding:4px;\">Th\u1EDDi gian<\/th><th style=\"border:1px solid #000; padding:4px;\">N\u1ED9i dung<\/th><th style=\"border:1px solid #000; padding:4px;\">Ph\u1EE5 tr\xE1ch<\/th><\/tr>\n        ").concat(s31.map(function (x) {
      return "<tr><td style=\"border:1px solid #000; padding:4px; text-align:center;\">".concat(esc(x.ThoiGian), "<\/td><td style=\"border:1px solid #000; padding:4px;\">").concat(esc(x.NoiDung), "<\/td><td style=\"border:1px solid #000; padding:4px;\">").concat(esc(x.PhuTrach), "<\/td><\/tr>");
    }).join(''), "\n      <\/table>\n      <table style=\"width:100%; margin-top:20px;\" class=\"no-break\">\n        <tr>\n          <td style=\"width:50%; font-size:11pt; vertical-align:top;\"><b><i>N\u01A1i nh\u1EADn:<\/i><\/b><br>- Ban Gi\xE1m hi\u1EC7u (\u0111\u1EC3 b/c);<br>- T\u1ED5 QLSV, BTQ KTX;<br>- 15 Ti\u1EC3u tr\u1EA1i;<br>- L\u01B0u: VT, KTX.<\/td>\n          <td style=\"width:50%; text-align:center; vertical-align:top;\"><b>").concat(esc(DB.config.GiamDocKTX), "<\/b><br><i>(K\xFD, ghi r\xF5 h\u1ECD t\xEAn v\xE0 \u0111\xF3ng d\u1EA5u)<\/i><\/td>\n        <\/tr>\n      <\/table>");
  } else if (docType === 'ds_trai') {
    html = buildNd30Header('BAN TỔ CHỨC HỘI TRẠI XUÂN') + "\n      <div style=\"text-align:center; font-weight:bold; font-size:13.5pt; margin:10px 0;\">DANH S\xC1CH PH\xC2N C\xD4NG NH\xC2N S\u1EF0 PH\u1EE4 TR\xC1CH & BAN \u0110I\u1EC0U H\xC0NH 15 TI\u1EC2U TR\u1EA0I<\/div>\n      <table class=\"nd30-tbl\" style=\"width:100%; border-collapse:collapse;\">\n        <tr>\n          <th style=\"border:1px solid #000; padding:4px;\">M\xE3<\/th>\n          <th style=\"border:1px solid #000; padding:4px;\">Ti\u1EC3u tr\u1EA1i<\/th>\n          <th style=\"border:1px solid #000; padding:4px;\">Th\u1EA7y/C\xF4 & SVTT<\/th>\n          <th style=\"border:1px solid #000; padding:4px;\">TV BTC (\u22643)<\/th>\n          <th style=\"border:1px solid #000; padding:4px;\">Tr\u1EA1i tr\u01B0\u1EDFng<\/th>\n          <th style=\"border:1px solid #000; padding:4px;\">Tr\u1EA1i ph\xF3 (\u22643)<\/th>\n          <th style=\"border:1px solid #000; padding:4px;\">Th\u1EE7 qu\u1EF9<\/th>\n          <th style=\"border:1px solid #000; padding:4px;\">Qu\xE2n s\u1ED1<\/th>\n        <\/tr>\n        ".concat(DB.camps.map(function (c) {
      var st = stats[c.MaTrai];
      var btc = formatCampBtcList(c).join('<br>');
      var tp = formatCampDeputiesList(c).join('<br>');
      return "<tr>\n            <td style=\"border:1px solid #000; padding:4px; text-align:center;\">".concat(c.MaTrai, "<\/td>\n            <td style=\"border:1px solid #000; padding:4px;\"><b>").concat(esc(c.TenTrai), "<\/b><\/td>\n            <td style=\"border:1px solid #000; padding:4px;\">GV: ").concat(esc(c.ThayCoPhuTrach), "<br>SVTT: ").concat(esc(c.SVThucTap), "<\/td>\n            <td style=\"border:1px solid #000; padding:4px;\">").concat(btc || '-', "<\/td>\n            <td style=\"border:1px solid #000; padding:4px;\"><b>").concat(esc(c.TraiTruong), "<\/b><\/td>\n            <td style=\"border:1px solid #000; padding:4px;\">").concat(tp || '-', "<\/td>\n            <td style=\"border:1px solid #000; padding:4px;\">").concat(esc(c.ThuQuy || '-'), "<\/td>\n            <td style=\"border:1px solid #000; padding:4px; text-align:center;\">Nam ").concat(st.nam, "/").concat(c.MaxNam, "<br>N\u1EEF ").concat(st.nu, "/").concat(c.MaxNu, "<\/td>\n          <\/tr>");
    }).join(''), "\n      <\/table>");
  } else if (docType === 'ds_traisinh') {
    var sorted = _toConsumableArray(DB.regs).sort(function (a, b) {
      return a.MaTrai.localeCompare(b.MaTrai);
    });
    html = buildNd30Header('BAN TỔ CHỨC HỘI TRẠI XUÂN') + "\n      <div style=\"text-align:center; font-weight:bold; font-size:14pt; margin:10px 0;\">DANH S\xC1CH TR\u1EA0I SINH \u0110\u0102NG K\xDD THAM GIA H\u1ED8I TR\u1EA0I XU\xC2N 2027<\/div>\n      <table class=\"nd30-tbl\" style=\"width:100%; border-collapse:collapse;\">\n        <tr><th style=\"border:1px solid #000; padding:4px;\">STT<\/th><th style=\"border:1px solid #000; padding:4px;\">Tr\u1EA1i<\/th><th style=\"border:1px solid #000; padding:4px;\">MSSV<\/th><th style=\"border:1px solid #000; padding:4px;\">H\u1ECD v\xE0 t\xEAn<\/th><th style=\"border:1px solid #000; padding:4px;\">GT<\/th><th style=\"border:1px solid #000; padding:4px;\">Ph\xF2ng<\/th><th style=\"border:1px solid #000; padding:4px;\">Size<\/th><\/tr>\n        ".concat(sorted.map(function (r, i) {
      return "<tr><td style=\"border:1px solid #000; padding:4px; text-align:center;\">".concat(i + 1, "<\/td><td style=\"border:1px solid #000; padding:4px; text-align:center;\">").concat(esc(r.MaTrai), "<\/td><td style=\"border:1px solid #000; padding:4px;\">").concat(esc(r.MSSV), "<\/td><td style=\"border:1px solid #000; padding:4px;\">").concat(esc(r.HoTen), "<\/td><td style=\"border:1px solid #000; padding:4px; text-align:center;\">").concat(esc(r.GioiTinh), "<\/td><td style=\"border:1px solid #000; padding:4px; text-align:center;\">").concat(esc(r.PhongO), "<\/td><td style=\"border:1px solid #000; padding:4px; text-align:center;\">").concat(esc(r.SizeAo), "<\/td><\/tr>");
    }).join(''), "\n      <\/table>");
  } else if (docType === 'phieu_cham') {
    html = buildNd30Header('BAN GIÁM KHẢO HỘI TRẠI') + "\n      <div style=\"text-align:center; font-weight:bold; font-size:14pt; margin:10px 0;\">PHI\u1EBEU CH\u1EA4M \u0110I\u1EC2M H\u1ED8I TR\u1EA0I XU\xC2N \u0110INH M\xD9I 2027<\/div>\n      <p>N\u1ED9i dung ph\u1EA7n thi: ....................................................... H\u1ECD t\xEAn Gi\xE1m kh\u1EA3o: .......................................................<\/p>\n      <table class=\"nd30-tbl\" style=\"width:100%; border-collapse:collapse;\">\n        <tr><th style=\"border:1px solid #000; padding:5px;\">STT<\/th><th style=\"border:1px solid #000; padding:5px;\">Ti\u1EC3u tr\u1EA1i<\/th><th style=\"border:1px solid #000; padding:5px;\">Ti\xEAu ch\xED 1<\/th><th style=\"border:1px solid #000; padding:5px;\">Ti\xEAu ch\xED 2<\/th><th style=\"border:1px solid #000; padding:5px;\">Ti\xEAu ch\xED 3<\/th><th style=\"border:1px solid #000; padding:5px;\">T\u1ED5ng c\u1ED9ng<\/th><th style=\"border:1px solid #000; padding:5px;\">Ghi ch\xFA<\/th><\/tr>\n        ".concat(DB.camps.map(function (c, i) {
      return "<tr><td style=\"border:1px solid #000; padding:6px; text-align:center;\">".concat(i + 1, "<\/td><td style=\"border:1px solid #000; padding:6px;\">").concat(esc(c.TenTrai), "<\/td><td style=\"border:1px solid #000;\"><\/td><td style=\"border:1px solid #000;\"><\/td><td style=\"border:1px solid #000;\"><\/td><td style=\"border:1px solid #000;\"><\/td><td style=\"border:1px solid #000;\"><\/td><\/tr>");
    }).join(''), "\n      <\/table>\n      <div style=\"text-align:right; margin-top:18px;\"><b>GI\xC1M KH\u1EA2O CH\u1EA4M THI<\/b><br><i>(K\xFD v\xE0 ghi r\xF5 h\u1ECD t\xEAn)<\/i><\/div>");
  } else if (docType === 'tonghop') {
    html = buildNd30Header('BAN TỔ CHỨC HỘI TRẠI XUÂN') + "\n      <div style=\"text-align:center; font-weight:bold; font-size:14pt; margin:10px 0;\">B\u1EA2NG T\u1ED4NG H\u1EE2P \u0110I\u1EC2M & X\u1EBEP H\u1EA0NG GI\u1EA2I TO\xC0N \u0110O\xC0N<\/div>\n      <table class=\"nd30-tbl\" style=\"width:100%; border-collapse:collapse;\">\n        <tr><th style=\"border:1px solid #000; padding:4px;\">H\u1EA1ng<\/th><th style=\"border:1px solid #000; padding:4px;\">Ti\u1EC3u tr\u1EA1i<\/th><th style=\"border:1px solid #000; padding:4px;\">Qu\xE1 tr\xECnh<\/th><th style=\"border:1px solid #000; padding:4px;\">T\u1EADp hu\u1EA5n<\/th><th style=\"border:1px solid #000; padding:4px;\">Truy\u1EC1n th\xF4ng<\/th><th style=\"border:1px solid #000; padding:4px;\">15 M\xF4n<\/th><th style=\"border:1px solid #000; padding:4px;\">T\u1ED4NG \u0110I\u1EC2M<\/th><\/tr>\n        ".concat(ranks.map(function (r) {
      return "<tr><td style=\"border:1px solid #000; padding:4px; text-align:center; font-weight:bold;\">".concat(r.rank, "<\/td><td style=\"border:1px solid #000; padding:4px;\"><b>").concat(esc(r.TenTrai), "<\/b><\/td><td style=\"border:1px solid #000; padding:4px; text-align:center;\">").concat(r.qt, "<\/td><td style=\"border:1px solid #000; padding:4px; text-align:center;\">").concat(r.th, "<\/td><td style=\"border:1px solid #000; padding:4px; text-align:center;\">").concat(r.tt, "<\/td><td style=\"border:1px solid #000; padding:4px; text-align:center;\">").concat(r.ht, "<\/td><td style=\"border:1px solid #000; padding:4px; text-align:center; font-weight:bold;\">").concat(r.total, "<\/td><\/tr>");
    }).join(''), "\n      <\/table>");
  } else if (docType === 'kinhphi') {
    var dt = 0,
      tc = 0;
    html = buildNd30Header('KÝ TÚC XÁ') + "\n      <div style=\"text-align:center; font-weight:bold; font-size:14pt; margin:10px 0;\">B\u1EA2NG D\u1EF0 TR\xD9 & QUY\u1EBET TO\xC1N KINH PH\xCD H\u1ED8I TR\u1EA0I XU\xC2N 2027<\/div>\n      <table class=\"nd30-tbl\" style=\"width:100%; border-collapse:collapse;\">\n        <tr><th style=\"border:1px solid #000; padding:4px;\">STT<\/th><th style=\"border:1px solid #000; padding:4px;\">N\u1ED9i dung chi<\/th><th style=\"border:1px solid #000; padding:4px;\">\u0110VT<\/th><th style=\"border:1px solid #000; padding:4px;\">SL<\/th><th style=\"border:1px solid #000; padding:4px;\">D\u1EF1 tr\xF9 (VN\u0110)<\/th><th style=\"border:1px solid #000; padding:4px;\">Th\u1EF1c chi (VN\u0110)<\/th><\/tr>\n        ".concat(DB.kinhPhi.map(function (x, i) {
      dt += Number(x.DuTru) || 0;
      tc += Number(x.ThucChi) || 0;
      return "<tr><td style=\"border:1px solid #000; padding:4px; text-align:center;\">".concat(i + 1, "<\/td><td style=\"border:1px solid #000; padding:4px;\">").concat(esc(x.NoiDung), "<\/td><td style=\"border:1px solid #000; padding:4px; text-align:center;\">").concat(esc(x.DVT), "<\/td><td style=\"border:1px solid #000; padding:4px; text-align:center;\">").concat(x.SoLuong, "<\/td><td style=\"border:1px solid #000; padding:4px; text-align:right;\">").concat(fmtMoney(x.DuTru), "<\/td><td style=\"border:1px solid #000; padding:4px; text-align:right;\">").concat(fmtMoney(x.ThucChi), "<\/td><\/tr>");
    }).join(''), "\n        <tr style=\"font-weight:bold;\"><td colspan=\"4\" style=\"border:1px solid #000; padding:4px; text-align:right;\">T\u1ED4NG C\u1ED8NG:<\/td><td style=\"border:1px solid #000; padding:4px; text-align:right;\">").concat(fmtMoney(dt), "<\/td><td style=\"border:1px solid #000; padding:4px; text-align:right;\">").concat(fmtMoney(tc), "<\/td><\/tr>\n      <\/table>");
  } else if (docType === 'giaykhen') {
    var top1 = ranks[0] || {
      TenTrai: 'Tiểu trại 01',
      TraiTruong: ''
    };
    html = buildCertificateHtml(top1.TenTrai, "Tr\u1EA1i tr\u01B0\u1EDFng \u0111\u1EA1i di\u1EC7n: ".concat(top1.TraiTruong, " \u2022 K\xFD t\xFAc x\xE1 \u0110H S\u01B0 ph\u1EA1m TP.HCM"), 'Giải Nhất Toàn Đoàn Hội Trại Xuân Đinh Mùi 2027');
  }
  document.getElementById('nd30LivePreview').innerHTML = html;
  document.getElementById('printMount').innerHTML = html;
}
function triggerWindowPrint() {
  if (!document.getElementById('printMount').innerHTML) {
    previewNd30Doc('kehoach');
  }
  window.print();
}
function normalizeDriveOrDirectImageUrl(rawUrl) {
  var s = String(rawUrl || '').trim();
  if (!s) return '';
  if (s.indexOf('data:image/') === 0) return s;
  var driveMatch = s.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=view&)?id=)([a-zA-Z0-9_-]{15,})/);
  if (driveMatch) {
    return 'https://lh3.googleusercontent.com/d/' + driveMatch[1];
  }
  return s;
}
function getEffectiveHeroImageSrc() {
  var custom = DB && DB.config ? normalizeDriveOrDirectImageUrl(DB.config.UI_HeroImage) : '';
  return custom || window.__DEFAULT_HERO_SRC__ || DEFAULT_HERO_IMG_REF;
}
function applyUiCustomizationToDom(externalCfg) {
  var cfg = externalCfg || (DB && DB.config ? DB.config : {});
  var setTxt = function setTxt(id, val, fallback) {
    var el = document.getElementById(id);
    if (el) el.innerText = val || fallback;
  };
  setTxt('uiLoginBadge', cfg.UI_LoginBadge, 'KÝ TÚC XÁ TRƯỜNG ĐẠI HỌC SƯ PHẠM TP.HCM');
  setTxt('uiLoginTitle', cfg.UI_LoginTitle, 'HỘI TRẠI XUÂN ĐINH MÙI 2027');
  setTxt('uiLoginSubtitle', cfg.UI_LoginSubtitle, 'Mừng Đảng quang vinh – Mừng Xuân Đinh Mùi • Cổng đăng ký & điều hành hội trại');
  setTxt('uiLoginFooter', cfg.UI_LoginFooter, '351A Đường Lạc Long Quân, Phường Hòa Bình, TP.HCM');
  if (!externalCfg) {
    setTxt('uiHeaderTitle', cfg.UI_HeaderTitle, 'HỘI TRẠI XUÂN ĐINH MÙI 2027');
    setTxt('uiHeaderSubtitle', cfg.UI_HeaderSubtitle, 'Ký túc xá Trường Đại học Sư phạm TP.HCM (HCMUE)');
    setTxt('uiHeaderTimeBadge', cfg.UI_TimeBadge, '19g00 30/12 – 00g30 01/01/2027');
    setTxt('uiHeroBadgeText', cfg.UI_HeroBadge, 'SINH VIÊN & CỰU SINH VIÊN KÝ TÚC XÁ MỪNG XUÂN ĐINH MÙI 2027');
    setTxt('heroTitle', cfg.UI_HeroTitle || cfg.TenHoiTrai, 'HỘI TRẠI XUÂN ĐINH MÙI – NĂM 2027');
    setTxt('heroDesc', cfg.UI_HeroSubtitle || cfg.MoTaNoiDung, '');
  }
  var customImg = normalizeDriveOrDirectImageUrl(cfg.UI_HeroImage);
  var heroSrc = customImg || DEFAULT_HERO_IMG_REF;
  ['mainHeroImage', 'gateBannerImg', 'cfgHeroImgPreview'].forEach(function (imgId) {
    var im = document.getElementById(imgId);
    if (im && heroSrc) im.src = heroSrc;
  });
  var showBlossoms = String(cfg.UI_ShowBlossoms || 'TRUE').toUpperCase() !== 'FALSE';
  var decor = document.getElementById('springDecorOverlay');
  if (decor) decor.classList.toggle('hidden', !showBlossoms);
}
function handleUploadCustomHeroImage(fileInput) {
  var file = fileInput && fileInput.files && fileInput.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function (ev) {
    var img = new Image();
    img.onload = function () {
      var maxW = 1120;
      var maxH = 630;
      var w = img.width;
      var h = img.height;
      if (w > maxW) {
        h = Math.round(h * (maxW / w));
        w = maxW;
      }
      if (h > maxH) {
        w = Math.round(w * (maxH / h));
        h = maxH;
      }
      var canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      var dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      DB.config.UI_HeroImage = dataUrl;
      var urlInp = document.getElementById('cfgUiHeroImageUrl');
      if (urlInp) urlInp.value = '[Đã tải ảnh từ thiết bị lên hệ thống]';
      applyUiCustomizationToDom();
      persistDb();
      showToast('Đã tải và áp dụng ảnh giao diện chính mới thành công!');
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
  fileInput.value = '';
}
function previewCustomHeroUrlInput(val) {
  var s = String(val || '').trim();
  if (!s || s.indexOf('[Đã tải ảnh') === 0) return;
  var norm = normalizeDriveOrDirectImageUrl(s);
  var prev = document.getElementById('cfgHeroImgPreview');
  if (prev && norm) prev.src = norm;
}
function clearCustomHeroImage() {
  DB.config.UI_HeroImage = '';
  var urlInp = document.getElementById('cfgUiHeroImageUrl');
  if (urlInp) urlInp.value = '';
  applyUiCustomizationToDom();
  persistDb();
  showToast('Đã khôi phục ảnh Xuân Đinh Mùi 2027 mặc định!');
}
function saveUiCustomizationConfig() {
  var g = function g(id) {
    return document.getElementById(id) ? document.getElementById(id).value.trim() : '';
  };
  DB.config.UI_LoginBadge = g('cfgUiLoginBadge');
  DB.config.UI_LoginTitle = g('cfgUiLoginTitle');
  DB.config.UI_LoginSubtitle = g('cfgUiLoginSubtitle');
  DB.config.UI_LoginFooter = g('cfgUiLoginFooter');
  DB.config.UI_HeaderTitle = g('cfgUiHeaderTitle');
  DB.config.UI_HeaderSubtitle = g('cfgUiHeaderSubtitle');
  DB.config.UI_TimeBadge = g('cfgUiTimeBadge');
  DB.config.UI_HeroBadge = g('cfgUiHeroBadge');
  DB.config.UI_HeroTitle = g('cfgUiHeroTitle');
  DB.config.UI_HeroSubtitle = g('cfgUiHeroSubtitle');
  var chk = document.getElementById('cfgUiShowBlossoms');
  DB.config.UI_ShowBlossoms = !chk || chk.checked ? 'TRUE' : 'FALSE';
  var urlRaw = g('cfgUiHeroImageUrl');
  if (urlRaw && urlRaw.indexOf('[Đã tải ảnh') !== 0) {
    DB.config.UI_HeroImage = normalizeDriveOrDirectImageUrl(urlRaw);
  } else if (!urlRaw && String(DB.config.UI_HeroImage || '').indexOf('data:image/') !== 0) {
    DB.config.UI_HeroImage = '';
  }
  applyUiCustomizationToDom();
  persistDb();
  renderCurrentAndGlobal();
  showToast('Đã lưu & áp dụng giao diện Trang đăng nhập và Giao diện chính!');
}
function resetUiCustomizationDefault() {
  askActionConfirm('Khôi phục Giao diện Xuân Đinh Mùi mặc định', 'Đặt lại toàn bộ tiêu đề trang đăng nhập, tiêu đề chính, hoa mai – hoa đào và ảnh giao diện về mặc định Xuân Đinh Mùi 2027?', 'Khôi phục mặc định', function () {
    DB.config.UI_LoginBadge = 'KÝ TÚC XÁ TRƯỜNG ĐẠI HỌC SƯ PHẠM TP.HCM';
    DB.config.UI_LoginTitle = 'HỘI TRẠI XUÂN ĐINH MÙI 2027';
    DB.config.UI_LoginSubtitle = 'Mừng Đảng quang vinh – Mừng Xuân Đinh Mùi • Cổng đăng ký & điều hành hội trại';
    DB.config.UI_LoginFooter = '351A Đường Lạc Long Quân, Phường Hòa Bình, TP.HCM';
    DB.config.UI_HeaderTitle = 'HỘI TRẠI XUÂN ĐINH MÙI 2027';
    DB.config.UI_HeaderSubtitle = 'Ký túc xá Trường Đại học Sư phạm TP.HCM (HCMUE)';
    DB.config.UI_TimeBadge = '19g00 30/12 – 00g30 01/01/2027';
    DB.config.UI_HeroBadge = 'SINH VIÊN & CỰU SINH VIÊN KÝ TÚC XÁ MỪNG XUÂN ĐINH MÙI 2027';
    DB.config.UI_HeroTitle = 'HỘI TRẠI XUÂN ĐINH MÙI – NĂM 2027';
    DB.config.UI_HeroSubtitle = 'Không gian hội xuân truyền thống gắn kết 15 Tiểu trại sinh viên & cựu sinh viên nội trú Ký túc xá Trường Đại học Sư phạm TP.HCM.';
    DB.config.UI_HeroImage = '';
    DB.config.UI_ShowBlossoms = 'TRUE';
    applyUiCustomizationToDom();
    persistDb();
    renderAdminModule();
    showToast('Đã khôi phục giao diện Xuân Đinh Mùi 2027 mặc định!');
  });
}
function renderAdminModule() {
  var setVal = function setVal(id, v) {
    var el = document.getElementById(id);
    if (el) el.value = v || '';
  };
  setVal('cfgUiLoginBadge', DB.config.UI_LoginBadge || 'KÝ TÚC XÁ TRƯỜNG ĐẠI HỌC SƯ PHẠM TP.HCM');
  setVal('cfgUiLoginTitle', DB.config.UI_LoginTitle || 'HỘI TRẠI XUÂN ĐINH MÙI 2027');
  setVal('cfgUiLoginSubtitle', DB.config.UI_LoginSubtitle || 'Mừng Đảng quang vinh – Mừng Xuân Đinh Mùi • Cổng đăng ký & điều hành hội trại');
  setVal('cfgUiLoginFooter', DB.config.UI_LoginFooter || '351A Đường Lạc Long Quân, Phường Hòa Bình, TP.HCM');
  setVal('cfgUiHeaderTitle', DB.config.UI_HeaderTitle || 'HỘI TRẠI XUÂN ĐINH MÙI 2027');
  setVal('cfgUiHeaderSubtitle', DB.config.UI_HeaderSubtitle || 'Ký túc xá Trường Đại học Sư phạm TP.HCM (HCMUE)');
  setVal('cfgUiTimeBadge', DB.config.UI_TimeBadge || '19g00 30/12 – 00g30 01/01/2027');
  setVal('cfgUiHeroBadge', DB.config.UI_HeroBadge || 'SINH VIÊN & CỰU SINH VIÊN KÝ TÚC XÁ MỪNG XUÂN ĐINH MÙI 2027');
  setVal('cfgUiHeroTitle', DB.config.UI_HeroTitle || DB.config.TenHoiTrai || 'HỘI TRẠI XUÂN ĐINH MÙI – NĂM 2027');
  setVal('cfgUiHeroSubtitle', DB.config.UI_HeroSubtitle || DB.config.MoTaNoiDung || '');
  var curHero = String(DB.config.UI_HeroImage || '');
  setVal('cfgUiHeroImageUrl', curHero.indexOf('data:image/') === 0 ? '[Đã tải ảnh từ thiết bị lên hệ thống]' : curHero);
  var chkBlossom = document.getElementById('cfgUiShowBlossoms');
  if (chkBlossom) chkBlossom.checked = String(DB.config.UI_ShowBlossoms || 'TRUE').toUpperCase() !== 'FALSE';
  var prevImg = document.getElementById('cfgHeroImgPreview');
  if (prevImg) prevImg.src = getEffectiveHeroImageSrc();
  document.getElementById('cfgTenHoiTrai').value = DB.config.TenHoiTrai || '';
  document.getElementById('cfgSoKeHoach').value = DB.config.SoKeHoach || '';
  document.getElementById('cfgNgayKy').value = DB.config.NgayKy || '';
  document.getElementById('cfgDiaDiem').value = DB.config.DiaDiem || '';
  document.getElementById('tbodyPermMatrix').innerHTML = DB.permMatrix.map(function (row) {
    var rc = row.RoleCode;
    var isAdmin = rc === 'admin';
    var isBtc = rc === 'thuong_truc_btc' || rc === 'thanh_vien_btc';
    return "<tr class=\"".concat(isAdmin ? 'bg-amber-50/70' : 'hover:bg-stone-50', "\">\n      <td class=\"py-2.5 px-3 text-left font-bold text-slate-800\">").concat(esc(row.RoleName), " <span class=\"text-[10px] text-stone-400\">(").concat(rc, ")<\/span><\/td>\n      ").concat(PERM_KEYS.map(function (k) {
      var adminOnlyKey = k === 'input_scores' || k === 'view_budget' || k === 'edit_budget' || k === 'print_nd30';
      var btcOnlyTask = k === 'manage_tasks' && !isAdmin && !isBtc;
      var stLockedFalse = rc === 'thuong_truc_btc' && (k === 'manage_camps' || k === 'edit_own_camp');
      var lockedFalse = !isAdmin && (adminOnlyKey || btcOnlyTask || stLockedFalse);
      var lockedTrue = isAdmin || (isBtc && k === 'manage_tasks');
      var isChecked = lockedFalse ? false : lockedTrue ? true : !!row[k];
      var isDisabled = isAdmin || lockedFalse || (isBtc && k === 'manage_tasks');
      return "<td class=\"py-2 px-1.5\"><input type=\"checkbox\" data-pm-role=\"".concat(rc, "\" data-pm-key=\"").concat(k, "\" ").concat(isChecked ? 'checked' : '', " ").concat(isDisabled ? 'disabled' : '', " class=\"w-4 h-4 accent-red-700 ").concat(isDisabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer', "\"><\/td>");
    }).join(''), "\n    <\/tr>");
  }).join('');
  renderAdminUsersTable();
}
function saveGeneralConfig() {
  DB.config.TenHoiTrai = document.getElementById('cfgTenHoiTrai').value.trim();
  DB.config.SoKeHoach = document.getElementById('cfgSoKeHoach').value.trim();
  DB.config.NgayKy = document.getElementById('cfgNgayKy').value.trim();
  DB.config.DiaDiem = document.getElementById('cfgDiaDiem').value.trim();
  persistDb();
  renderCurrentAndGlobal();
  showToast('Đã lưu cấu hình thông tin chung của Hội trại!');
}
function savePermMatrix() {
  DB.permMatrix.forEach(function (row) {
    if (row.RoleCode === 'admin') {
      PERM_KEYS.forEach(function (k) {
        return row[k] = true;
      });
      return;
    }
    PERM_KEYS.forEach(function (k) {
      var cb = document.querySelector("input[data-pm-role=\"".concat(row.RoleCode, "\"][data-pm-key=\"").concat(k, "\"]"));
      if (cb) row[k] = cb.checked;
    });
  });
  persistDb();
  applyRoleVisibility();
  showToast('Đã lưu Ma trận phân quyền 7 vai trò!');
}
function onChangeUaRoleScopeHint() {
  var roleEl = document.getElementById('uaRole');
  var allChk = document.getElementById('uaCampAll');
  var gridWrap = document.getElementById('uaMultiCampGrid');
  if (!roleEl || !allChk || !gridWrap) return;
  var role = roleEl.value;
  if (role === 'admin' || role === 'thuong_truc_btc') {
    allChk.checked = true;
  } else if (role === 'thanh_vien_btc' || role === 'trai_truong' || role === 'trai_pho') {
    if (allChk.dataset.userToggled !== '1') allChk.checked = false;
  }
  gridWrap.classList.toggle('opacity-50', allChk.checked);
}
function toggleUaAllCampsCheckbox(chk) {
  chk.dataset.userToggled = '1';
  var gridWrap = document.getElementById('uaMultiCampGrid');
  if (gridWrap) gridWrap.classList.toggle('opacity-50', chk.checked);
}
function isValidEmailClient(em) {
  var s = String(em || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}
function resolveStaffUserEmail(u) {
  if (!u) return '';
  var direct = String(u.Email || '').trim().toLowerCase();
  if (isValidEmailClient(direct)) return direct;
  var uname = String(u.Username || '').trim();
  if (uname.indexOf('@') !== -1 && isValidEmailClient(uname.toLowerCase())) {
    return uname.toLowerCase();
  }
  var svByU = findStudentInMasterByMssvOrRaw(uname);
  if (svByU && isValidEmailClient(svByU.Email)) return String(svByU.Email).trim().toLowerCase();
  var svByN = findStudentInMasterByMssvOrRaw(u.FullName);
  if (svByN && isValidEmailClient(svByN.Email)) return String(svByN.Email).trim().toLowerCase();
  var normN = String(u.FullName || '').replace(/\([^)]*\)/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
  if (normN && normN.length >= 4) {
    var regMatch = (DB.regs || []).find(function (r) {
      var rn = String(r.HoTen || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
      return rn === normN && isValidEmailClient(r.Email);
    });
    if (regMatch) return String(regMatch.Email).trim().toLowerCase();
  }
  return '';
}
function isStaffMailTargetRole(roleCode) {
  return roleCode === 'thuong_truc_btc' || roleCode === 'thanh_vien_btc' || roleCode === 'trai_truong' || roleCode === 'trai_pho';
}
function renderAdminUsersTable() {
  var tb = document.getElementById('tbodyUsersList');
  if (!tb || !DB || !Array.isArray(DB.users)) return;
  DB.users.forEach(function (u) {
    if (!u.Email) {
      var autoEm = resolveStaffUserEmail(u);
      if (autoEm) u.Email = autoEm;
    }
    if (!u.TrangThaiMailTK) u.TrangThaiMailTK = 'Chưa gửi';
    if (u.ThoiGianGuiMailTK === undefined) u.ThoiGianGuiMailTK = '';
  });
  var roleFltEl = document.getElementById('fltAdminUserRole');
  var mailFltEl = document.getElementById('fltAdminUserMail');
  var qEl = document.getElementById('inpAdminUserSearch');
  var roleFlt = roleFltEl ? roleFltEl.value : 'all';
  var mailFlt = mailFltEl ? mailFltEl.value : 'all';
  var q = String(qEl ? qEl.value : '').trim().toLowerCase();

  var staffGroup = DB.users.filter(function (u) {
    return u.Active !== false && isStaffMailTargetRole(u.Role);
  });
  var staffWithEmail = staffGroup.filter(function (u) {
    return isValidEmailClient(u.Email);
  }).length;
  var staffSent = staffGroup.filter(function (u) {
    return String(u.TrangThaiMailTK || '').indexOf('Đã gửi') === 0;
  }).length;
  var statsEl = document.getElementById('lblAdminUserMailStats');
  if (statsEl) {
    statsEl.innerHTML = 'Nhóm BTC / TT / TP: <b class="text-red-800">' + staffGroup.length + ' TK</b> • Có Email: <b class="text-blue-700">' + staffWithEmail + '/' + staffGroup.length + '</b> • Đã gửi Mail: <b class="text-emerald-700">' + staffSent + '/' + staffGroup.length + '</b>';
  }

  var filtered = DB.users.filter(function (u) {
    if (roleFlt === 'staff_mail_group') {
      if (!isStaffMailTargetRole(u.Role)) return false;
    } else if (roleFlt !== 'all' && u.Role !== roleFlt) {
      return false;
    }
    var hasEm = isValidEmailClient(u.Email);
    var isSent = String(u.TrangThaiMailTK || '').indexOf('Đã gửi') === 0;
    if (mailFlt === 'unsent' && isSent) return false;
    if (mailFlt === 'sent' && !isSent) return false;
    if (mailFlt === 'missing_email' && hasEm) return false;
    if (q) {
      var hay = (u.Username + ' ' + u.FullName + ' ' + (u.Email || '') + ' ' + (u.MaTrai || '') + ' ' + getRoleTitle(u.Role)).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });

  if (!filtered.length) {
    tb.innerHTML = '<tr><td colspan="8" class="py-6 text-center text-stone-400">Không có tài khoản nào khớp bộ lọc hiện tại.</td></tr>';
    return;
  }

  tb.innerHTML = filtered.map(function (u) {
    var hasEm = isValidEmailClient(u.Email);
    var stMail = String(u.TrangThaiMailTK || 'Chưa gửi');
    var isSent = stMail.indexOf('Đã gửi') === 0;
    var isErr = stMail.indexOf('Lỗi') === 0;
    var mailBadge = isSent
      ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">' + esc(stMail) + '</span>' + (u.ThoiGianGuiMailTK ? '<div class="text-[10px] text-stone-400 mt-0.5">' + esc(u.ThoiGianGuiMailTK) + '</div>' : '')
      : isErr
        ? '<span class="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold text-[11px]">' + esc(stMail) + '</span>'
        : '<span class="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 font-semibold text-[11px]">Chưa gửi</span>';

    var emailCell = hasEm
      ? '<div class="font-semibold text-slate-800">' + esc(u.Email) + '</div>'
      : '<button type="button" onclick="openUserAccountModal(\'' + esc(u.Username) + '\')" class="text-[11px] font-bold text-amber-700 hover:underline">+ Bổ sung Email</button>';

    var canSendBtn = u.Role !== 'trai_sinh';
    var sendBtnHtml = canSendBtn
      ? '<button type="button" onclick="sendSingleStaffAccountMail(\'' + esc(u.Username) + '\')" class="px-2.5 py-1 rounded-lg ' + (isSent ? 'bg-stone-100 hover:bg-emerald-50 text-emerald-800 border border-emerald-300' : 'bg-emerald-600 hover:bg-emerald-700 text-white') + ' font-bold text-[11px]">' + (isSent ? 'Gửi lại Mail' : 'Gửi Mail TK') + '</button>'
      : '';

    return '<tr class="hover:bg-stone-50">' +
      '<td data-label="Username" class="py-2.5 px-3 font-extrabold text-blue-700">' + esc(u.Username) + '</td>' +
      '<td data-label="Họ và tên" class="py-2.5 px-3 font-semibold">' + esc(u.FullName) + '</td>' +
      '<td data-label="Vai trò" class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full bg-red-50 text-red-800 border border-red-200 font-bold text-[11px]">' + esc(getRoleTitle(u.Role)) + '</span></td>' +
      '<td data-label="Phạm vi Trại" class="py-2.5 px-3 font-semibold">' + (u.MaTrai === 'ALL' ? 'Toàn hội trại (ALL)' : esc(u.MaTrai)) + '</td>' +
      '<td data-label="Email TK" class="py-2.5 px-3 break-all">' + emailCell + '</td>' +
      '<td data-label="TT Mail TK" class="py-2.5 px-3 text-center">' + mailBadge + '</td>' +
      '<td data-label="Trạng thái" class="py-2.5 px-3 text-center">' + (u.Active ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">Hoạt động</span>' : '<span class="px-2 py-0.5 rounded-full bg-stone-200 text-stone-600 font-bold text-[11px]">Đã khóa</span>') + '</td>' +
      '<td data-label="Thao tác" class="py-2.5 px-3 text-center whitespace-nowrap space-x-1.5 mob-actions-wrap">' + sendBtnHtml + '<button type="button" onclick="openUserAccountModal(\'' + esc(u.Username) + '\')" class="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px]">Sửa</button></td>' +
    '</tr>';
  }).join('');
}
function autoFillUaEmailFromSv() {
  var uEl = document.getElementById('uaUser');
  var nEl = document.getElementById('uaName');
  var eEl = document.getElementById('uaEmail');
  if (!eEl) return;
  var found = resolveStaffUserEmail({
    Username: uEl ? uEl.value : '',
    FullName: nEl ? nEl.value : '',
    Email: ''
  });
  if (found) {
    eEl.value = found;
    showToast('Đã tự động điền Email từ dữ liệu Sinh viên KTX: ' + found, 'info');
  } else {
    showToast('Không tìm thấy Email khớp MSSV/Họ tên trong Kho SV, vui lòng nhập trực tiếp!', 'info');
  }
}
function openUserAccountModal(username) {
  var u = username ? DB.users.find(function (x) {
    return x.Username === username;
  }) : null;
  var resolvedEmail = u ? (u.Email || resolveStaffUserEmail(u) || '') : '';
  var rawScope = String(u ? u.MaTrai || 'ALL' : 'TT01').trim();
  var isAllScope = rawScope.toUpperCase() === 'ALL';
  var selectedSet = {};
  if (!isAllScope) {
    rawScope.split(/[,;|\s]+/).forEach(function (tok) {
      var c = normalizeCampCodeClient(tok);
      if (c) selectedSet[c] = true;
    });
  }
  var roleOpts = ROLES.map(function (r) {
    var sel = (u && u.Role === r.code) || (!u && r.code === 'thanh_vien_btc') ? 'selected' : '';
    return '<option value="' + r.code + '" ' + sel + '>' + esc(r.name) + '</option>';
  }).join('');
  var campChks = DB.camps.map(function (c) {
    var shortName = c.TenTrai.replace(/^Tiểu trại \d+\s*[–-]\s*/i, '');
    return '<label class="inline-flex items-center gap-1.5 p-1.5 rounded-lg bg-white border border-stone-200 hover:border-red-400 cursor-pointer">' +
      '<input type="checkbox" name="uaCampChk" value="' + c.MaTrai + '" ' + (selectedSet[c.MaTrai] ? 'checked' : '') + ' onchange="document.getElementById(\'uaCampAll\').checked=false; document.getElementById(\'uaMultiCampGrid\').classList.remove(\'opacity-50\');" class="w-3.5 h-3.5 accent-red-700">' +
      '<span class="truncate font-semibold" title="' + esc(c.TenTrai) + '"><b>' + esc(c.MaTrai) + '</b> – ' + esc(shortName) + '</span>' +
    '</label>';
  }).join('');

  var bodyHtml =
    '<div class="space-y-3 text-xs">' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">' +
        '<div><label class="block font-bold mb-1">Username</label><input type="text" id="uaUser" value="' + esc(u ? u.Username : '') + '" ' + (u ? 'readonly' : '') + ' placeholder="VD: btc_nam hoặc MSSV..." class="w-full border border-stone-300 rounded-xl px-3 py-1.5 font-bold"></div>' +
        '<div><label class="block font-bold mb-1">Mật khẩu ' + (u ? '(hiện tại: ' + esc(u.Password || '123456') + ')' : '') + '</label><input type="text" id="uaPass" value="' + esc(u ? u.Password : '123456') + '" placeholder="123456" class="w-full border border-stone-300 rounded-xl px-3 py-1.5 font-mono font-bold text-red-900"></div>' +
      '</div>' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">' +
        '<div><label class="block font-bold mb-1">Họ và tên người dùng</label><input type="text" id="uaName" value="' + esc(u ? u.FullName : '') + '" placeholder="Nhập họ và tên..." class="w-full border border-stone-300 rounded-xl px-3 py-1.5"></div>' +
        '<div>' +
          '<div class="flex items-center justify-between mb-1">' +
            '<label class="font-bold">Email nhận tài khoản</label>' +
            '<button type="button" onclick="autoFillUaEmailFromSv()" class="text-[11px] font-bold text-blue-700 hover:underline">Tra từ Kho SV</button>' +
          '</div>' +
          '<input type="email" id="uaEmail" value="' + esc(resolvedEmail) + '" placeholder="example@student.hcmue.edu.vn" class="w-full border border-stone-300 rounded-xl px-3 py-1.5">' +
        '</div>' +
      '</div>' +
      '<div>' +
        '<label class="block font-bold mb-1">Vai trò phân quyền</label>' +
        '<select id="uaRole" onchange="onChangeUaRoleScopeHint()" class="w-full border border-stone-300 rounded-xl px-3 py-1.5 font-bold text-red-900 bg-amber-50/40">' + roleOpts + '</select>' +
        '<p class="text-[11px] text-stone-500 mt-1"><b>Thành viên BTC</b> xem mục <b>Phân công BTC</b> và có quyền tương đương <b>Trại trưởng</b> tại các trại được tích chọn.</p>' +
      '</div>' +
      '<div class="p-3 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">' +
        '<div class="flex items-center justify-between gap-2 flex-wrap">' +
          '<span class="font-extrabold text-slate-800">Phạm vi Tiểu trại phụ trách (chọn 1 hoặc nhiều trại):</span>' +
          '<label class="inline-flex items-center gap-1.5 cursor-pointer font-bold text-red-800">' +
            '<input type="checkbox" id="uaCampAll" ' + (isAllScope ? 'checked' : '') + ' data-user-toggled="' + (u ? '1' : '0') + '" onchange="toggleUaAllCampsCheckbox(this)" class="w-4 h-4 accent-red-700">' +
            '<span>Toàn hội trại (ALL)</span>' +
          '</label>' +
        '</div>' +
        '<div id="uaMultiCampGrid" class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pt-1 ' + (isAllScope ? 'opacity-50' : '') + '">' + campChks + '</div>' +
      '</div>' +
      '<div class="flex items-center justify-between gap-3 flex-wrap pt-1">' +
        '<label class="inline-flex items-center gap-2 cursor-pointer">' +
          '<input type="checkbox" id="uaActive" ' + (!u || u.Active ? 'checked' : '') + ' class="w-4 h-4 accent-emerald-600">' +
          '<span class="font-bold">Cho phép tài khoản hoạt động</span>' +
        '</label>' +
        '<label class="inline-flex items-center gap-2 cursor-pointer text-emerald-800">' +
          '<input type="checkbox" id="uaSendMailAfterSave" class="w-4 h-4 accent-emerald-600">' +
          '<span class="font-extrabold">Gửi ngay Email thông tin tài khoản sau khi lưu</span>' +
        '</label>' +
      '</div>' +
    '</div>';

  var footerHtml =
    '<button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-bold">Hủy</button>' +
    '<button type="button" onclick="saveUserAccountModal()" class="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-extrabold">Lưu tài khoản</button>';

  openModal(u ? ('Chỉnh sửa Tài khoản: ' + u.Username) : 'Tạo Tài khoản Điều hành Mới', bodyHtml, footerHtml, 'max-w-xl');
}
function saveUserAccountModal() {
  var uname = document.getElementById('uaUser').value.trim();
  var pass = document.getElementById('uaPass').value.trim();
  var fullName = document.getElementById('uaName').value.trim();
  var email = String(document.getElementById('uaEmail') ? document.getElementById('uaEmail').value : '').trim().toLowerCase();
  var sendNow = !!(document.getElementById('uaSendMailAfterSave') && document.getElementById('uaSendMailAfterSave').checked);
  if (!uname || !fullName) {
    showToast('Vui lòng nhập đủ Username và Họ tên!', 'error');
    return;
  }
  if (email && !isValidEmailClient(email)) {
    showToast('Địa chỉ Email nhận tài khoản không hợp lệ!', 'error');
    return;
  }
  if (sendNow && !isValidEmailClient(email)) {
    showToast('Vui lòng nhập Email hợp lệ để gửi thông tin tài khoản ngay sau khi lưu!', 'error');
    return;
  }
  var role = uname.toLowerCase() === 'admin' ? 'admin' : document.getElementById('uaRole').value;
  var isAllChecked = role === 'admin' || document.getElementById('uaCampAll') && document.getElementById('uaCampAll').checked;
  var maTrai = 'ALL';
  if (!isAllChecked) {
    var picked = Array.from(document.querySelectorAll('input[name="uaCampChk"]:checked')).map(function (el) {
      return el.value;
    });
    if (!picked.length && (role === 'thanh_vien_btc' || role === 'trai_truong' || role === 'trai_pho')) {
      showToast('Vui lòng tích chọn ít nhất 01 Tiểu trại phụ trách!', 'error');
      return;
    }
    maTrai = picked.length ? picked.join(', ') : 'ALL';
  }
  var active = uname.toLowerCase() === 'admin' ? true : document.getElementById('uaActive').checked;
  var existing = DB.users.find(function (x) {
    return x.Username.toLowerCase() === uname.toLowerCase();
  });
  if (existing) {
    if (pass) existing.Password = pass;
    existing.FullName = fullName;
    existing.Role = role;
    existing.MaTrai = maTrai;
    existing.Active = active;
    if (email) existing.Email = email;
  } else {
    DB.users.push({
      Username: uname,
      Password: pass || '123456',
      FullName: fullName,
      Role: role,
      MaTrai: maTrai,
      Active: active,
      Email: email,
      TrangThaiMailTK: 'Chưa gửi',
      ThoiGianGuiMailTK: ''
    });
  }
  persistDb();
  closeModal();
  renderAdminModule();
  if (sendNow) {
    var overrideMap = {};
    overrideMap[uname.toLowerCase()] = email;
    dispatchStaffAccountEmailsRequest([uname], overrideMap, false, '');
  } else {
    showToast('Đã lưu tài khoản ' + uname + ' (' + maTrai + ')!');
  }
}
function autoSyncStaffUsersFromCamps() {
  if (!isAdminUser()) {
    showToast('Chỉ Admin mới có quyền cấp tài khoản tự động!', 'error');
    return;
  }
  var normKey = function normKey(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  };
  var slugify = function slugify(s) {
    return normKey(s).replace(/\s+/g, '');
  };
  var isPlaceholderStaff = function isPlaceholderStaff(raw) {
    var k = normKey(raw);
    if (!k || k === '-') return true;
    return /^(dc btc|tv btc|trai truong|trai pho|thu quy|svtt|sv thuc tap|thay co|dai dien|ban lien lac|pho bll|ho tro|nguyen thanh ha|le quoc hung|pham minh khoi)/.test(k);
  };
  var btcMap = {};
  var ttMap = {};
  var tpMap = {};
  var extractIdentity = function extractIdentity(rawVal) {
    var s = String(rawVal || '').trim();
    if (!s || isPlaceholderStaff(s)) return null;
    var sv = findStudentInMasterByMssvOrRaw(s);
    var pm = s.match(/\(([0-9A-Za-z.\-_]{5,20})\)/);
    var mssv = sv && sv.MSSV ? String(sv.MSSV).trim() : pm ? pm[1] : '';
    var cleanName = sv && sv.HoTen ? String(sv.HoTen).trim() : s.replace(/\([^)]*\)/g, '').trim();
    var email = sv && sv.Email ? String(sv.Email).trim().toLowerCase() : '';
    if (!cleanName) return null;
    var idKey = mssv ? 'M_' + normMssvClient(mssv) : 'N_' + normKey(cleanName);
    return {
      idKey: idKey,
      mssv: mssv,
      cleanName: cleanName,
      email: email
    };
  };
  var pushToRoleMap = function pushToRoleMap(mapObj, rawVal, maTrai) {
    var info = extractIdentity(rawVal);
    if (!info) return;
    if (!mapObj[info.idKey]) {
      mapObj[info.idKey] = {
        mssv: info.mssv,
        name: info.cleanName,
        email: info.email || '',
        camps: []
      };
    } else if (!mapObj[info.idKey].email && info.email) {
      mapObj[info.idKey].email = info.email;
    }
    if (mapObj[info.idKey].camps.indexOf(maTrai) === -1) mapObj[info.idKey].camps.push(maTrai);
  };
  (DB.camps || []).forEach(function (c) {
    [c.BTCPhuTrach1, c.BTCPhuTrach2, c.BTCPhuTrach3].forEach(function (rawBtc) {
      pushToRoleMap(btcMap, rawBtc, c.MaTrai);
    });
    pushToRoleMap(ttMap, c.TraiTruong, c.MaTrai);
    [c.TraiPho1, c.TraiPho2, c.TraiPho3].forEach(function (rawTp) {
      pushToRoleMap(tpMap, rawTp, c.MaTrai);
    });
  });
  var roleRank = {
    thanh_vien_btc: 3,
    trai_truong: 2,
    trai_pho: 1
  };
  var roleShortTag = {
    thanh_vien_btc: 'BTC ',
    trai_truong: 'TT ',
    trai_pho: 'TP '
  };
  var created = 0,
    updated = 0;
  var upsertRoleAccount = function upsertRoleAccount(entry, targetRole, prefix) {
    var campStr = entry.camps.join(', ');
    var nName = normKey(entry.name);
    var mk = entry.mssv ? normMssvClient(entry.mssv) : '';
    var exist = DB.users.find(function (u) {
      if (u.Role === 'admin' || u.Role === 'thuong_truc_btc') return false;
      var uMk = normMssvClient(u.Username);
      var uName = normKey(String(u.FullName || '').replace(/\([^)]*\)/g, ''));
      if (mk && uMk && uMk === mk) return true;
      if (nName && uName && uName === nName && (u.Role === targetRole || roleRank[u.Role])) return true;
      return false;
    });
    if (exist) {
      var mergedCamps = [];
      String(exist.MaTrai || '').split(/[,;|\s]+/).forEach(function (tok) {
        var cc = normalizeCampCodeClient(tok);
        if (cc && mergedCamps.indexOf(cc) === -1) mergedCamps.push(cc);
      });
      entry.camps.forEach(function (cc) {
        if (mergedCamps.indexOf(cc) === -1) mergedCamps.push(cc);
      });
      var nextMaTrai = mergedCamps.join(', ') || campStr;
      var curRank = roleRank[exist.Role] || 0;
      var tgtRank = roleRank[targetRole] || 0;
      var nextRole = tgtRank > curRank ? targetRole : exist.Role;
      var changed = false;
      if (exist.MaTrai !== nextMaTrai || exist.Role !== nextRole) {
        exist.MaTrai = nextMaTrai;
        exist.Role = nextRole;
        changed = true;
      }
      if (!exist.Email && entry.email) {
        exist.Email = entry.email;
        changed = true;
      }
      if (changed) updated++;
    } else {
      var baseU = entry.mssv ? normMssvClient(entry.mssv).toLowerCase() : prefix + '_' + slugify(entry.name).slice(0, 14);
      if (!baseU) baseU = prefix + '_' + entry.camps[0].toLowerCase();
      var finalU = baseU;
      var seq = 2;
      while (DB.users.some(function (u) {
        return u.Username.toLowerCase() === finalU.toLowerCase();
      })) {
        finalU = baseU + seq;
        seq++;
      }
      var newAcc = {
        Username: finalU,
        Password: '123456',
        FullName: entry.name + ' (' + (roleShortTag[targetRole] || '') + campStr + ')',
        Role: targetRole,
        MaTrai: campStr,
        Active: true,
        Email: entry.email || '',
        TrangThaiMailTK: 'Chưa gửi',
        ThoiGianGuiMailTK: ''
      };
      if (!newAcc.Email) newAcc.Email = resolveStaffUserEmail(newAcc);
      DB.users.push(newAcc);
      created++;
    }
  };
  Object.keys(btcMap).forEach(function (k) {
    return upsertRoleAccount(btcMap[k], 'thanh_vien_btc', 'btc');
  });
  Object.keys(ttMap).forEach(function (k) {
    return upsertRoleAccount(ttMap[k], 'trai_truong', 'tt');
  });
  Object.keys(tpMap).forEach(function (k) {
    return upsertRoleAccount(tpMap[k], 'trai_pho', 'tp');
  });
  if (created === 0 && updated === 0) {
    showToast('Tất cả BTC, Trại trưởng & Trại phó thực tế trong 15 Trại đã có đầy đủ tài khoản!', 'info');
    return;
  }
  persistDb();
  renderAdminModule();
  showToast('Đã cấp mới ' + created + ' tài khoản và cập nhật ' + updated + ' tài khoản BTC / Trại trưởng / Trại phó (MK mặc định: 123456)!');
}
function getDefaultWebAppLoginUrl() {
  if (DB && DB.config && DB.config.WebAppUrl) return String(DB.config.WebAppUrl).trim();
  try {
    var href = String(window.location.href || '').split('?')[0].split('#')[0];
    if (/^https?:\/\//i.test(href)) return href;
  } catch (e) {}
  return '';
}
function sendSingleStaffAccountMail(username) {
  var u = (DB.users || []).find(function (x) {
    return x.Username === username;
  });
  if (!u) return;
  var curEmail = u.Email || resolveStaffUserEmail(u) || '';
  if (curEmail && !u.Email) u.Email = curEmail;
  var bodyHtml =
    '<div class="space-y-3 text-xs">' +
      '<div class="p-3 rounded-2xl bg-red-50/70 border border-red-200 space-y-1">' +
        '<div>Họ và tên: <b class="text-slate-900">' + esc(u.FullName) + '</b></div>' +
        '<div>Vai trò: <b class="text-red-800">' + esc(getRoleTitle(u.Role)) + '</b> • Phạm vi: <b>' + esc(u.MaTrai === 'ALL' ? 'Toàn hội trại (ALL)' : u.MaTrai) + '</b></div>' +
        '<div>Username: <code class="font-extrabold text-blue-800">' + esc(u.Username) + '</code> • Mật khẩu: <code class="font-extrabold text-red-800">' + esc(u.Password || '123456') + '</code></div>' +
      '</div>' +
      '<div>' +
        '<label class="block font-bold text-slate-700 mb-1">Địa chỉ Email nhận thông tin tài khoản (*)</label>' +
        '<input type="email" id="inpSingleStaffEmail" value="' + esc(curEmail) + '" placeholder="nhap_email@student.hcmue.edu.vn" class="w-full border border-stone-300 rounded-xl px-3 py-2 font-semibold">' +
      '</div>' +
      '<div>' +
        '<label class="block font-bold text-slate-700 mb-1">Link Web App đăng nhập đính kèm trong Mail</label>' +
        '<input type="text" id="inpSingleStaffUrl" value="' + esc(getDefaultWebAppLoginUrl()) + '" placeholder="https://script.google.com/macros/s/.../exec" class="w-full border border-stone-300 rounded-xl px-3 py-1.5 text-[11px]">' +
      '</div>' +
      '<div>' +
        '<label class="block font-bold text-slate-700 mb-1">Ghi chú thêm của BTC (tùy chọn)</label>' +
        '<input type="text" id="inpSingleStaffNote" placeholder="VD: Nhờ đ/c đăng nhập kiểm tra quân số tiểu trại trước 17g00..." class="w-full border border-stone-300 rounded-xl px-3 py-1.5">' +
      '</div>' +
    '</div>';
  var footerHtml =
    '<button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-bold">Hủy</button>' +
    '<button type="button" id="btnConfirmSingleStaffMail" onclick="confirmSendSingleStaffMail(\'' + esc(u.Username) + '\')" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">Gửi Email ngay</button>';
  openModal('Gửi Email Tài khoản: ' + u.Username, bodyHtml, footerHtml, 'max-w-lg');
}
function confirmSendSingleStaffMail(username) {
  var emEl = document.getElementById('inpSingleStaffEmail');
  var urlEl = document.getElementById('inpSingleStaffUrl');
  var noteEl = document.getElementById('inpSingleStaffNote');
  var em = String(emEl ? emEl.value : '').trim().toLowerCase();
  if (!isValidEmailClient(em)) {
    showToast('Vui lòng nhập địa chỉ Email hợp lệ trước khi gửi!', 'error');
    return;
  }
  var u = (DB.users || []).find(function (x) {
    return x.Username === username;
  });
  if (u) u.Email = em;
  var webUrl = String(urlEl ? urlEl.value : '').trim();
  if (webUrl && DB.config) DB.config.WebAppUrl = webUrl;
  var note = String(noteEl ? noteEl.value : '').trim();
  var overrides = {};
  overrides[username.toLowerCase()] = em;
  closeModal();
  dispatchStaffAccountEmailsRequest([username], overrides, false, note, webUrl);
}
function openBulkSendStaffMailModal() {
  (DB.users || []).forEach(function (u) {
    if (!u.Email) {
      var autoEm = resolveStaffUserEmail(u);
      if (autoEm) u.Email = autoEm;
    }
  });
  var campOpts = '<option value="ALL">Tất cả 15 Tiểu trại &amp; BTC chung</option>' + (DB.camps || []).map(function (c) {
    return '<option value="' + c.MaTrai + '">' + esc(c.TenTrai) + '</option>';
  }).join('');
  var bodyHtml =
    '<div class="space-y-3.5 text-xs">' +
      '<div class="p-3 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2">' +
        '<div class="font-extrabold text-red-900">1. Chọn nhóm vai trò cần gửi Email thông tin tài khoản đăng nhập:</div>' +
        '<div class="flex items-center gap-3 flex-wrap">' +
          '<label class="inline-flex items-center gap-1.5 font-bold cursor-pointer"><input type="checkbox" name="chkBulkRole" value="thuong_truc_btc" checked onchange="renderBulkStaffMailPreviewList()" class="w-4 h-4 accent-red-700"> Thường trực BTC</label>' +
          '<label class="inline-flex items-center gap-1.5 font-bold cursor-pointer"><input type="checkbox" name="chkBulkRole" value="thanh_vien_btc" checked onchange="renderBulkStaffMailPreviewList()" class="w-4 h-4 accent-red-700"> Thành viên BTC</label>' +
          '<label class="inline-flex items-center gap-1.5 font-bold cursor-pointer"><input type="checkbox" name="chkBulkRole" value="trai_truong" checked onchange="renderBulkStaffMailPreviewList()" class="w-4 h-4 accent-red-700"> Trại trưởng</label>' +
          '<label class="inline-flex items-center gap-1.5 font-bold cursor-pointer"><input type="checkbox" name="chkBulkRole" value="trai_pho" checked onchange="renderBulkStaffMailPreviewList()" class="w-4 h-4 accent-red-700"> Trại phó</label>' +
          '<label class="inline-flex items-center gap-1.5 font-semibold text-stone-600 cursor-pointer"><input type="checkbox" name="chkBulkRole" value="ctv" onchange="renderBulkStaffMailPreviewList()" class="w-4 h-4 accent-red-700"> Cộng tác viên</label>' +
        '</div>' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">' +
          '<div>' +
            '<label class="block font-bold text-slate-700 mb-1">Chế độ lọc tài khoản</label>' +
            '<select id="selBulkStaffMailMode" onchange="renderBulkStaffMailPreviewList()" class="w-full border border-stone-300 rounded-xl px-2.5 py-1.5 bg-white font-semibold">' +
              '<option value="all">Hiển thị tất cả (gửi mới &amp; gửi lại)</option>' +
              '<option value="unsent">Chỉ tài khoản Chưa gửi Mail</option>' +
            '</select>' +
          '</div>' +
          '<div>' +
            '<label class="block font-bold text-slate-700 mb-1">Lọc theo Tiểu trại</label>' +
            '<select id="selBulkStaffMailCamp" onchange="renderBulkStaffMailPreviewList()" class="w-full border border-stone-300 rounded-xl px-2.5 py-1.5 bg-white font-semibold">' + campOpts + '</select>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">' +
        '<div>' +
          '<label class="block font-bold text-slate-700 mb-1">Link Web App đăng nhập (hiển thị nút bấm trong Email)</label>' +
          '<input type="text" id="inpBulkStaffWebUrl" value="' + esc(getDefaultWebAppLoginUrl()) + '" placeholder="https://script.google.com/macros/s/.../exec" class="w-full border border-stone-300 rounded-xl px-3 py-1.5 text-[11px]">' +
        '</div>' +
        '<div>' +
          '<label class="block font-bold text-slate-700 mb-1">Ghi chú chung gửi kèm (tùy chọn)</label>' +
          '<input type="text" id="inpBulkStaffNote" placeholder="VD: Vui lòng đăng nhập tại tab Ban Tổ chức / Điều hành..." class="w-full border border-stone-300 rounded-xl px-3 py-1.5">' +
        '</div>' +
      '</div>' +
      '<div class="border border-stone-200 rounded-2xl overflow-hidden">' +
        '<div class="px-3 py-2 bg-stone-100 border-b border-stone-200 flex items-center justify-between gap-2 flex-wrap">' +
          '<label class="inline-flex items-center gap-1.5 font-extrabold text-slate-800 cursor-pointer">' +
            '<input type="checkbox" id="chkBulkStaffSelectAll" checked onchange="toggleBulkStaffSelectAll(this.checked)" class="w-4 h-4 accent-emerald-600">' +
            '<span>Danh sách nhận Email tài khoản (có thể nhập/sửa Email trực tiếp bên dưới)</span>' +
          '</label>' +
          '<span id="lblBulkStaffPreviewCount" class="text-[11px] font-bold text-emerald-800"></span>' +
        '</div>' +
        '<div class="max-h-64 overflow-y-auto">' +
          '<table class="w-full text-xs text-left">' +
            '<thead class="bg-stone-50 text-stone-600 font-bold border-b border-stone-200 sticky top-0">' +
              '<tr>' +
                '<th class="py-2 px-2.5 w-8 text-center">Chọn</th>' +
                '<th class="py-2 px-2.5">Tài khoản / Họ tên</th>' +
                '<th class="py-2 px-2.5">Vai trò &amp; Trại</th>' +
                '<th class="py-2 px-2.5">Email nhận thông tin đăng nhập</th>' +
                '<th class="py-2 px-2.5 text-center">TT Mail</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody id="tbodyBulkStaffMailList" class="divide-y divide-stone-100"></tbody>' +
          '</table>' +
        '</div>' +
      '</div>' +
    '</div>';
  var footerHtml =
    '<button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl bg-stone-200 text-stone-800 text-xs font-bold">Đóng</button>' +
    '<button type="button" id="btnExecBulkStaffMail" onclick="executeSendStaffAccountEmails()" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">📧 Phát hành Email cho các tài khoản đã chọn</button>';
  openModal('Gửi Email Thông tin Tài khoản (BTC • Trại trưởng • Trại phó)', bodyHtml, footerHtml, 'max-w-3xl');
  renderBulkStaffMailPreviewList();
}
function toggleBulkStaffSelectAll(checked) {
  document.querySelectorAll('input[name="chkStaffMailUser"]').forEach(function (cb) {
    if (!cb.disabled) cb.checked = checked;
  });
  updateBulkStaffSelectedCount();
}
function updateInlineStaffUserEmail(username, newVal) {
  var em = String(newVal || '').trim().toLowerCase();
  var u = (DB.users || []).find(function (x) {
    return x.Username === username;
  });
  if (u) {
    u.Email = em;
    persistDb();
  }
  var rowCb = document.querySelector('input[name="chkStaffMailUser"][value="' + username + '"]');
  if (rowCb) {
    var valid = isValidEmailClient(em);
    rowCb.disabled = !valid;
    rowCb.checked = valid;
  }
  updateBulkStaffSelectedCount();
}
function updateBulkStaffSelectedCount() {
  var allCbs = Array.from(document.querySelectorAll('input[name="chkStaffMailUser"]'));
  var checkedCnt = allCbs.filter(function (cb) {
    return cb.checked && !cb.disabled;
  }).length;
  var lbl = document.getElementById('lblBulkStaffPreviewCount');
  if (lbl) lbl.innerText = 'Đã chọn gửi: ' + checkedCnt + ' / ' + allCbs.length + ' tài khoản';
}
function renderBulkStaffMailPreviewList() {
  var tb = document.getElementById('tbodyBulkStaffMailList');
  if (!tb) return;
  var pickedRoles = Array.from(document.querySelectorAll('input[name="chkBulkRole"]:checked')).map(function (el) {
    return el.value;
  });
  var modeEl = document.getElementById('selBulkStaffMailMode');
  var campEl = document.getElementById('selBulkStaffMailCamp');
  var onlyUnsent = modeEl && modeEl.value === 'unsent';
  var campFilter = campEl ? campEl.value : 'ALL';

  var list = (DB.users || []).filter(function (u) {
    if (u.Active === false) return false;
    if (pickedRoles.indexOf(u.Role) === -1) return false;
    var isSent = String(u.TrangThaiMailTK || '').indexOf('Đã gửi') === 0;
    if (onlyUnsent && isSent) return false;
    if (campFilter && campFilter !== 'ALL') {
      var rawMa = String(u.MaTrai || '').toUpperCase();
      if (rawMa !== 'ALL' && rawMa.split(/[,;|\s]+/).indexOf(campFilter) === -1) return false;
    }
    return true;
  });

  if (!list.length) {
    tb.innerHTML = '<tr><td colspan="5" class="py-6 text-center text-stone-400">Không có tài khoản nào thuộc bộ lọc trên. Bạn có thể bấm "⚡ Cấp/Đồng bộ User BTC, TT & TP từ 15 Trại" trước!</td></tr>';
    updateBulkStaffSelectedCount();
    return;
  }

  tb.innerHTML = list.map(function (u) {
    var hasEm = isValidEmailClient(u.Email);
    var st = String(u.TrangThaiMailTK || 'Chưa gửi');
    var isSent = st.indexOf('Đã gửi') === 0;
    return '<tr class="hover:bg-stone-50">' +
      '<td class="py-2 px-2.5 text-center">' +
        '<input type="checkbox" name="chkStaffMailUser" value="' + esc(u.Username) + '" ' + (hasEm ? 'checked' : 'disabled') + ' onchange="updateBulkStaffSelectedCount()" class="w-4 h-4 accent-emerald-600">' +
      '</td>' +
      '<td class="py-2 px-2.5">' +
        '<div class="font-extrabold text-blue-800">' + esc(u.Username) + ' <span class="text-[10px] font-mono text-stone-400">(MK: ' + esc(u.Password || '123456') + ')</span></div>' +
        '<div class="text-slate-700 font-medium">' + esc(u.FullName) + '</div>' +
      '</td>' +
      '<td class="py-2 px-2.5">' +
        '<div class="font-bold text-red-800">' + esc(getRoleTitle(u.Role)) + '</div>' +
        '<div class="text-[11px] text-stone-500">' + esc(u.MaTrai === 'ALL' ? 'Toàn hội trại' : u.MaTrai) + '</div>' +
      '</td>' +
      '<td class="py-2 px-2.5">' +
        '<input type="email" value="' + esc(u.Email || '') + '" onchange="updateInlineStaffUserEmail(\'' + esc(u.Username) + '\', this.value)" placeholder="Nhập email để gửi..." class="w-full border ' + (hasEm ? 'border-stone-300 bg-white' : 'border-amber-400 bg-amber-50/60') + ' rounded-lg px-2.5 py-1 text-xs font-semibold">' +
      '</td>' +
      '<td class="py-2 px-2.5 text-center">' + (isSent ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">' + esc(st) + '</span>' : '<span class="px-2 py-0.5 rounded-full bg-stone-100 text-stone-500 text-[10px] font-semibold">Chưa gửi</span>') + '</td>' +
    '</tr>';
  }).join('');
  updateBulkStaffSelectedCount();
}
function executeSendStaffAccountEmails() {
  var pickedUsers = Array.from(document.querySelectorAll('input[name="chkStaffMailUser"]:checked')).filter(function (cb) {
    return !cb.disabled;
  }).map(function (cb) {
    return cb.value;
  });
  if (!pickedUsers.length) {
    showToast('Vui lòng chọn ít nhất 01 tài khoản đã có địa chỉ Email hợp lệ!', 'error');
    return;
  }
  var urlEl = document.getElementById('inpBulkStaffWebUrl');
  var noteEl = document.getElementById('inpBulkStaffNote');
  var webUrl = String(urlEl ? urlEl.value : '').trim();
  var note = String(noteEl ? noteEl.value : '').trim();
  if (webUrl && DB.config) DB.config.WebAppUrl = webUrl;

  var emailOverrides = {};
  pickedUsers.forEach(function (uname) {
    var u = (DB.users || []).find(function (x) {
      return x.Username === uname;
    });
    if (u && isValidEmailClient(u.Email)) {
      emailOverrides[uname.toLowerCase()] = u.Email.trim().toLowerCase();
    }
  });
  closeModal();
  dispatchStaffAccountEmailsRequest(pickedUsers, emailOverrides, false, note, webUrl);
}
function dispatchStaffAccountEmailsRequest(usernames, emailOverrides, onlyUnsent, customNote, webAppUrl) {
  var cleanUrl = webAppUrl || getDefaultWebAppLoginUrl();
  if (isGasRuntime()) {
    showToast('Đang gửi Email thông tin tài khoản qua Gmail...', 'info');
    var reqPayload = {
      usernames: usernames,
      emailOverrides: emailOverrides || {},
      onlyUnsent: !!onlyUnsent,
      customNote: customNote || '',
      webAppUrl: cleanUrl
    };
    callGasWithRetry('sendStaffAccountEmailsGas', [JSON.stringify(reqPayload)], function (res) {
      if (!res || (!res.success && !res.sentCount)) {
        showToast(res && res.message ? res.message : 'Không gửi được Email tài khoản! Hãy kiểm tra quyền gửi Mail trên Apps Script.', 'error');
        return;
      }
      if (res.db) {
        applyLoadedGasDb({
          db: res.db,
          mailQuota: res.quotaRemaining
        });
      }
      var tNow = nowVNStr();
      (res.sentDetails || []).forEach(function (item) {
        DB.mailLogs.unshift({
          id: 'MAIL_STAFF_' + Date.now() + Math.floor(Math.random() * 999),
          to: item.email,
          subject: '[Tài khoản Điều hành] ' + item.role + ' – ' + (DB.config.TenHoiTrai || 'Hội trại Xuân 2027'),
          time: tNow,
          type: 'STAFF_ACC',
          zalo: cleanUrl || '',
          summary: 'Đã gửi thông tin đăng nhập Username: ' + item.username + ' (' + item.role + ').'
        });
      });
      updateMailBadge();
      renderAdminModule();
      showToast(res.message || ('Đã gửi ' + res.sentCount + ' Email tài khoản thành công!'));
    }, function (err) {
      showToast('Lỗi kết nối máy chủ khi gửi Email tài khoản: ' + (err && err.message ? err.message : err), 'error');
    });
    return;
  }

  var tSim = nowVNStr();
  var sentCnt = 0;
  var targetSet = {};
  (usernames || []).forEach(function (un) {
    targetSet[String(un).toLowerCase()] = true;
  });
  (DB.users || []).forEach(function (u) {
    var uk = String(u.Username || '').toLowerCase();
    if (!targetSet[uk]) return;
    if (emailOverrides && emailOverrides[uk]) u.Email = emailOverrides[uk];
    if (!isValidEmailClient(u.Email)) return;
    var wasSent = String(u.TrangThaiMailTK || '').indexOf('Đã gửi') === 0;
    if (onlyUnsent && wasSent) return;
    u.TrangThaiMailTK = wasSent ? 'Đã gửi lại' : 'Đã gửi';
    u.ThoiGianGuiMailTK = tSim;
    sentCnt++;
    DB.mailLogs.unshift({
      id: 'MAIL_STAFF_' + Date.now() + Math.floor(Math.random() * 999),
      to: u.Email,
      subject: (wasSent ? '[Cập nhật TK] ' : '[Tài khoản Điều hành] ') + getRoleTitle(u.Role) + ' – ' + (DB.config.TenHoiTrai || 'Hội trại Xuân 2027'),
      time: tSim,
      type: 'STAFF_ACC',
      zalo: cleanUrl || '',
      summary: 'Họ tên: ' + u.FullName + ' • Vai trò: ' + getRoleTitle(u.Role) + ' (' + u.MaTrai + ') • Username: ' + u.Username + ' • Mật khẩu: ' + (u.Password || '123456') + (customNote ? (' • Ghi chú: ' + customNote) : '')
    });
  });
  persistDb();
  updateMailBadge();
  renderAdminModule();
  showToast('Đã phát hành ' + sentCnt + ' Email thông tin tài khoản (xem chi tiết tại Hộp thư Gmail góc phải trên)!');
}
function exportSystemJson() {
  var blob = new Blob([JSON.stringify(DB, null, 2)], {
    type: 'application/json;charset=utf-8;'
  });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = "SaoLuu_TraiXuan2027_KTX_HCMUE_".concat(new Date().toISOString().slice(0, 10), ".json");
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Đã tải xuống file sao lưu toàn bộ dữ liệu (.json)!');
}
function importSystemJson(fileInput) {
  var f = fileInput.files && fileInput.files[0];
  if (!f) return;
  var reader = new FileReader();
  reader.onload = function (e) {
    try {
      var parsed = JSON.parse(e.target.result);
      if (!parsed || !Array.isArray(parsed.camps)) {
        showToast('File JSON không đúng cấu trúc Hội trại Xuân 2027!', 'error');
        return;
      }
      DB = parsed;
      persistDb({
        saveCamps: true
      });
      renderCurrentAndGlobal();
      showToast('Đã khôi phục thành công toàn bộ dữ liệu từ bản sao lưu!');
    } catch (err) {
      showToast('Không đọc được file JSON!', 'error');
    }
  };
  reader.readAsText(f);
  fileInput.value = '';
}
function loadRichDemoDataConfirm() {
  askActionConfirm('Nạp lại bộ dữ liệu mẫu đầy đủ', 'Hệ thống sẽ khởi tạo lại 15 Tiểu trại kèm điểm mẫu, danh sách trại sinh mẫu, bốc thăm 3 đợt và đội Kéo co mẫu để bạn trình diễn / kiểm thử. Tiếp tục?', 'Nạp dữ liệu mẫu', function () {
    DB = buildInitialDatabase(true);
    persistDb();
    renderCurrentAndGlobal();
    showToast('Đã nạp bộ dữ liệu mẫu đầy đủ!');
  });
}
function resetBlankProductionConfirm() {
  askActionConfirm('Đặt về 0 điểm & 0 đăng ký để chạy chính thức', 'Toàn bộ 15 Tiểu trại, 21 mốc lịch trình, 15 môn thi và kinh phí dự trù vẫn giữ nguyên, nhưng <b>điểm thi và danh sách đăng ký trại sinh sẽ đặt về 0<\/b> để sẵn sàng mở cổng thật. Tiếp tục?', 'Đặt về dữ liệu trống', function () {
    var freshBlank = buildInitialDatabase(false);
    DB.regs = [];
    DB.shirtRegs = [];
    DB.diemThi = DB.camps.map(function (c) {
      return {
        MaTrai: c.MaTrai,
        D_DungTrai: 0,
        D_TCDanGian: 0,
        D_TCLienHoan: 0,
        D_TroChoiLon: 0,
        D_TrangNguyen: 0,
        D_MamNguQua: 0,
        D_DanVu: 0,
        D_Semaphore: 0,
        D_TrangPhuc: 0,
        D_HoaTrang: 0,
        D_DieuNhayVN: 0,
        D_BaoTuong: 0,
        D_ThuPhap: 0,
        D_CamNhan: 0,
        D_ThiepXuan: 0,
        D_Logo: 0,
        D_KyLuat: 0,
        GhiChuKL: ''
      };
    });
    DB.diemToanDoan = DB.camps.map(function (c) {
      var row = {
        MaTrai: c.MaTrai,
        QT_TratTu: 0,
        QT_DiemCong: 0,
        QT_DiemTru: 0,
        QT_HoTroSe: 0,
        QT_KichLua: 0,
        QT_VanNgheKM: 0,
        QT_DungTrai: 0,
        TH_TDDNVN: 0,
        TH_THSe: 0,
        TH_TDSemaphore: 0,
        TT_L1: 0,
        TT_L2: 0,
        GhiChu: ''
      };
      (DB.cauHinhMonThi || freshBlank.cauHinhMonThi).forEach(function (m) {
        row[m.MaMon] = 'KHONG';
      });
      return row;
    });
    DB.danhGiaThiDua = [];
    DB.attendance = [];
    DB.keoCo = [];
    persistDb();
    renderCurrentAndGlobal();
    showToast('Đã đặt điểm thi về 0 (giữ nguyên toàn bộ thông tin 15 Tiểu trại, Tài khoản & DataSinhVien)!');
  });
}
function downloadExcelWorkbook(sheetsArr, filename) {
  if (typeof XLSX === 'undefined') {
    if (sheetsArr.length && sheetsArr[0].rows.length) {
      exportRowsToCsv(sheetsArr[0].rows, filename.replace(/\.xlsx$/i, '.csv'));
    }
    return;
  }
  var wb = XLSX.utils.book_new();
  sheetsArr.forEach(function (s) {
    var ws = XLSX.utils.json_to_sheet(s.rows.length ? s.rows : [{
      'Ghi chú': 'Chưa có dữ liệu'
    }]);
    XLSX.utils.book_append_sheet(wb, ws, String(s.name).slice(0, 31));
  });
  XLSX.writeFile(wb, filename);
  showToast("\u0110\xE3 xu\u1EA5t file Excel: ".concat(filename));
}
function exportRowsToCsv(rows, filename) {
  if (!rows.length) {
    showToast('Không có dữ liệu để xuất!', 'error');
    return;
  }
  var headers = Object.keys(rows[0]);
  var q = function q(v) {
    return '"' + String(v == null ? '' : v).split('"').join('""') + '"';
  };
  var csv = "\uFEFF" + [headers.map(q).join(',')].concat(rows.map(function (r) {
    return headers.map(function (h) {
      return q(r[h]);
    }).join(',');
  })).join('\r\n');
  var blob = new Blob([csv], {
    type: 'text/csv;charset=utf-8;'
  });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("\u0110\xE3 xu\u1EA5t file CSV: ".concat(filename));
}
function formatRegsForSheet(list) {
  return list.map(function (r, i) {
    var c = DB.camps.find(function (x) {
      return x.MaTrai === r.MaTrai;
    }) || {};
    return {
      'STT': i + 1,
      'Mã Trại': r.MaTrai,
      'Tên Tiểu trại': c.TenTrai || r.MaTrai,
      'MSSV': r.MSSV,
      'Họ và tên': r.HoTen,
      'Giới tính': r.GioiTinh,
      'Số điện thoại': r.SDT || '',
      'Phòng KTX': r.PhongO,
      'Ngành học': r.NganhHoc,
      'Size áo': r.SizeAo || '',
      'Ảnh Thẻ trại': (function () { var p = getOriginalPortraitDriveUrls_(r, DB); if (!p.rawUrl) return 'Chưa tải ảnh'; if (p.fileId) return p.viewUrl; return (p.rawUrl.indexOf('data:') === 0 || p.rawUrl.indexOf('blob:') === 0) ? 'Đã có ảnh' : p.rawUrl; })(),
      'Dung lượng Ảnh': getCamperPortraitSizeInfo_(r, DB).label || (getOriginalPortraitDriveUrls_(r, DB).rawUrl ? 'Chưa đo' : ''),
      'Duyệt Ảnh thẻ': getPortraitApprovalInfo_(r, DB).status || 'Chưa có ảnh',
      'Màu áo': c.MauAo || '',
      'Email': r.Email,
      'Thời gian ĐK': r.ThoiGianDK,
      'Email XN': r.TrangThaiMail || '',
      'Link Zalo': c.LinkZalo || ''
    };
  });
}
function exportToanDoanExcel() {
  if (APP.user && APP.user.role === 'thanh_vien_btc') {
    showToast('Thành viên BTC không có quyền xuất Excel toàn bộ 15 Tiểu trại!', 'error');
    return;
  }
  var ranks = computeAllRankings();
  var rows = ranks.map(function (r) {
    var d = DB.diemToanDoan.find(function (x) {
      return x.MaTrai === r.MaTrai;
    }) || {};
    var obj = {
      'Hạng': r.rank,
      'Mã Trại': r.MaTrai,
      'Tiểu trại': r.TenTrai,
      'Trại trưởng': r.TraiTruong,
      'TỔNG TOÀN ĐOÀN': r.total,
      'Quá trình': r.qt,
      'Tập huấn': r.th,
      'Truyền thông': r.tt,
      '16 Môn Hội trại': r.ht
    };
    DB.cauHinhMonThi.forEach(function (m) {
      obj[m.TenMon] = getAwardPoint(m.MaMon, d[m.MaMon]);
    });
    return obj;
  });
  downloadExcelWorkbook([{
    name: 'XepHang_ToanDoan',
    rows: rows
  }], 'BangDiem_ToanDoan_TraiXuan2027.xlsx');
}
function exportSingleCampExcel(maTrai) {
  if (!canUserViewCamp(maTrai)) {
    showToast('Bạn chỉ được xuất danh sách Tiểu trại mình phụ trách!', 'error');
    return;
  }
  var sub = DB.regs.filter(function (r) {
    return r.MaTrai === maTrai;
  });
  downloadExcelWorkbook([{
    name: maTrai,
    rows: formatRegsForSheet(sub)
  }], "DS_TraiSinh_".concat(maTrai, "_TraiXuan2027.xlsx"));
}
function exportAllCampsMultiSheetExcel() {
  if (!canExportAll15CampsExcel()) {
    showToast('Tài khoản của bạn không có quyền xuất Excel toàn bộ 15 Tiểu trại!', 'error');
    return;
  }
  var visCamps = getVisibleCampsList();
  var stats = getCampStatsMap();
  var sumRows = visCamps.map(function (c, i) {
    return {
      'STT': i + 1,
      'Mã Trại': c.MaTrai,
      'Tên Tiểu trại': c.TenTrai,
      'Trang phục Dân tộc': c.DanTocBocTham || '',
      'Thầy/Cô phụ trách (01)': c.ThayCoPhuTrach || '',
      'SV Thực tập (01)': c.SVThucTap || '',
      'TV BTC 1': c.BTCPhuTrach1 || c.BTCPhuTrach || '',
      'TV BTC 2': c.BTCPhuTrach2 || '',
      'TV BTC 3': c.BTCPhuTrach3 || '',
      'Trại trưởng (01)': c.TraiTruong || '',
      'Trại phó 1': c.TraiPho1 || '',
      'Trại phó 2': c.TraiPho2 || '',
      'Trại phó 3': c.TraiPho3 || '',
      'Thủ quỹ (01)': c.ThuQuy || '',
      'Màu áo': c.MauAo,
      'Nam ĐK': stats[c.MaTrai].nam,
      'Max Nam': c.MaxNam,
      'Nữ ĐK': stats[c.MaTrai].nu,
      'Max Nữ': c.MaxNu,
      'Tổng ĐK': stats[c.MaTrai].total,
      'Link Zalo': c.LinkZalo
    };
  });
  var sheets = [{
    name: 'TongHop_15Trai',
    rows: sumRows
  }, {
    name: 'TatCa_TraiSinh',
    rows: formatRegsForSheet(DB.regs.filter(function (r) {
      return canUserViewCamp(r.MaTrai);
    }))
  }];
  visCamps.forEach(function (c) {
    sheets.push({
      name: c.MaTrai,
      rows: formatRegsForSheet(DB.regs.filter(function (r) {
        return r.MaTrai === c.MaTrai;
      }))
    });
  });
  downloadExcelWorkbook(sheets, 'HoSo_15TieuTrai_TraiXuan2027_KTX_HCMUE.xlsx');
}
function exportFilteredRegsExcel() {
  var selCampVal = (document.getElementById('fltStdCamp') || {}).value || '';
  if (APP.user && APP.user.role === 'thanh_vien_btc' && !selCampVal) {
    showToast('Thành viên BTC vui lòng chọn 1 Tiểu trại cụ thể để xuất danh sách (không xuất toàn bộ 15 trại)!', 'error');
    return;
  }
  downloadExcelWorkbook([{
    name: 'DS_DangKy',
    rows: formatRegsForSheet(getFilteredRegList())
  }], 'DS_TraiSinh_Loc_TraiXuan2027.xlsx');
}
function exportFilteredRegsCSV() {
  var selCampVal = (document.getElementById('fltStdCamp') || {}).value || '';
  if (APP.user && APP.user.role === 'thanh_vien_btc' && !selCampVal) {
    showToast('Thành viên BTC vui lòng chọn 1 Tiểu trại cụ thể để xuất danh sách (không xuất toàn bộ 15 trại)!', 'error');
    return;
  }
  exportRowsToCsv(formatRegsForSheet(getFilteredRegList()), 'DS_TraiSinh_Loc_TraiXuan2027.csv');
}
function exportShirtsExcel() {
  var sizes = getShirtSizes();
  var rows = getVisibleCampsList().map(function (c) {
    var regs = DB.regs.filter(function (r) {
      return r.MaTrai === c.MaTrai;
    });
    var rObj = {
      'Mã Trại': c.MaTrai,
      'Tiểu trại': c.TenTrai,
      'Màu áo': c.MauAo
    };
    sizes.forEach(function (sz) {
      rObj['Size ' + sz] = regs.filter(function (r) {
        return String(r.SizeAo).toUpperCase() === sz;
      }).length;
    });
    rObj['Tổng áo'] = regs.length;
    return rObj;
  });
  downloadExcelWorkbook([{
    name: 'SizeAo_15Trai',
    rows: rows
  }], 'TongHop_SizeAo_TraiXuan2027.xlsx');
}
function exportBocThamExcel() {
  var rows = getVisibleCampsList().map(function (c) {
    var b = DB.bocTham.find(function (x) {
      return x.MaTrai === c.MaTrai;
    }) || {};
    return {
      'Mã Trại': c.MaTrai,
      'Tiểu trại': c.TenTrai,
      'Đợt 1': b.Dot1_KetQua || '',
      'Ghi chú Đ1': b.Dot1_GhiChu || '',
      'Đợt 2': b.Dot2_KetQua || '',
      'Ghi chú Đ2': b.Dot2_GhiChu || '',
      'Đợt 3': b.Dot3_KetQua || '',
      'Ghi chú Đ3': b.Dot3_GhiChu || ''
    };
  });
  downloadExcelWorkbook([{
    name: 'BocTham_3Dot',
    rows: rows
  }], 'KetQua_BocTham_TraiXuan2027.xlsx');
}
function exportKeoCoExcel() {
  var rows = DB.keoCo.filter(function (k) {
    return canUserViewCamp(k.MaTrai);
  }).map(function (k, i) {
    return {
      'STT': i + 1,
      'Tiểu trại': k.MaTrai,
      'Vai trò': k.VaiTroVDV,
      'MSSV': k.MSSV,
      'Họ và tên': k.HoTen,
      'Giới tính': k.GioiTinh,
      'Cân nặng (kg)': k.CanNangKg,
      'Trạng thái': k.TrangThaiCan,
      'Thời gian cân': k.ThoiGianCan,
      'Ghi chú': k.GhiChu
    };
  });
  downloadExcelWorkbook([{
    name: 'KeoCo_CanKy',
    rows: rows
  }], 'DS_KeoCo_CanKy_TraiXuan2027.xlsx');
}
function exportEvaluationExcel() {
  return;
  var rows = DB.danhGiaThiDua.map(function (x, i) {
    return {
      'STT': i + 1,
      'Nhóm': (EVAL_META[x.NhomDoiTuong] || {}).title || x.NhomDoiTuong,
      'Đơn vị': x.MaTrai,
      'MSSV': x.MSSV,
      'Họ và tên': x.HoTen,
      'Vai trò': x.VaiTro,
      'TC1': x.TC1,
      'TC2': x.TC2,
      'TC3': x.TC3,
      'TC4': x.TC4,
      'Tổng điểm': x.TongDiem,
      'Xếp loại': x.XepLoai,
      'Nhận xét': x.NhanXet
    };
  });
  downloadExcelWorkbook([{
    name: 'DanhGia_ThiDua',
    rows: rows
  }], 'DanhGia_ThiDua_TraiXuan2027.xlsx');
}
function exportBudgetExcel() {
  if (!canViewBtcBudget()) {
    showToast('Chỉ Thường trực BTC và Admin mới được xem/xuất bảng dự trù kinh phí!', 'error');
    return;
  }
  var rows = DB.kinhPhi.map(function (x, i) {
    return {
      'STT': i + 1,
      'Nhóm': x.Nhom,
      'Nội dung': x.NoiDung,
      'ĐVT': x.DVT,
      'Số lượng': x.SoLuong,
      'Đơn giá': x.DonGia,
      'Dự trù': x.DuTru,
      'Thực chi': x.ThucChi,
      'Chênh lệch': (Number(x.DuTru) || 0) - (Number(x.ThucChi) || 0),
      'Ghi chú': x.GhiChu
    };
  });
  downloadExcelWorkbook([{
    name: 'KinhPhi_2027',
    rows: rows
  }], 'DuTru_QuyetToan_TraiXuan2027.xlsx');
}
var COUNTDOWN_TIMER = null;
function startTimers() {
  if (COUNTDOWN_TIMER) clearInterval(COUNTDOWN_TIMER);
  var openTarget = new Date('2026-12-30T19:00:00+07:00').getTime();
  var newYearTarget = new Date('2027-01-01T00:00:00+07:00').getTime();
  var tick = function tick() {
    var now = Date.now();
    var target = openTarget;
    var label = 'Đếm ngược Nhập trại (19g00 • 30/12/2026)';
    if (now >= openTarget && now < newYearTarget) {
      target = newYearTarget;
      label = 'Đếm ngược Đón Năm Mới 2027 (00g00 • 01/01)';
    }
    var lblEl = document.getElementById('lblCountdownTarget');
    if (lblEl) lblEl.innerText = label;
    var diff = Math.max(0, Math.floor((target - now) / 1000));
    var d = Math.floor(diff / 86400);
    var h = Math.floor(diff % 86400 / 3600);
    var m = Math.floor(diff % 3600 / 60);
    var s = diff % 60;
    var set = function set(id, v) {
      var el = document.getElementById(id);
      if (el) el.innerText = String(v).padStart(2, '0');
    };
    set('cdDays', d);
    APP.syncLeft--;
    if (APP.syncLeft <= 0) {
      APP.syncLeft = 300;
      if (!document.hidden && isGasRuntime() && APP.user && APP.gasDbLoaded && !GAS_SAVE_TIMER) {
        triggerSyncData(true);
      }
    }
    APP.quotaPollLeft = (typeof APP.quotaPollLeft === 'number' ? APP.quotaPollLeft : 60) - 1;
    if (APP.quotaPollLeft <= 0) {
      APP.quotaPollLeft = 60;
      if (!document.hidden && isGasRuntime() && APP.user && !isCamperRoleUser()) {
        refreshLiveMailQuota(true);
      }
    }
    if (document.hidden) return;
    set('cdHours', h);
    set('cdMins', m);
    set('cdSecs', s);
    var sm = String(Math.floor(APP.syncLeft / 60)).padStart(2, '0');
    var ss = String(APP.syncLeft % 60).padStart(2, '0');
    var syncLbl = document.getElementById('lblSyncCountdown');
    if (syncLbl) syncLbl.innerText = "".concat(sm, ":").concat(ss);
  };
  tick();
  COUNTDOWN_TIMER = setInterval(tick, 1000);
}
function triggerSyncData() {
  var silent = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : false;
  APP.syncLeft = 300;
  if (isGasRuntime()) {
    if (!silent) showToast('Đang làm mới dữ liệu theo phạm vi tài khoản...', 'info');
    var method = APP.user ? 'loadWebAppDbForUserGas' : 'loadFullWebAppDb';
    var args = APP.user ? [JSON.stringify(buildClientUserContext())] : [];
    callGasWithRetry(method, args, function (res) {
      if (res && res.success) {
        applyLoadedGasDb(res);
        renderCurrentAndGlobal();
        if (!silent) showToast('✓ Đã cập nhật dữ liệu mới nhất thành công!');
      } else if (!silent) {
        showToast(res && res.message || 'Không thể tải dữ liệu từ Google Sheets!', 'error');
      }
    }, function () {
      if (!silent) showToast('Lỗi kết nối khi đồng bộ từ Google Sheets!', 'error');
    }, 1);
    return;
  }
  persistDb();
  if (!silent) {
    renderCurrentAndGlobal();
    showToast('Đã đồng bộ dữ liệu trên trình duyệt!');
  }
}
function initMobileEnhancements_() {
  try {
    var savedMode = localStorage.getItem('HCMUE_TX2027_MOB_TBL_MODE');
    if (savedMode === 'table') {
      document.body.classList.add('force-mobile-table');
    }
  } catch (e) {}
  syncMobileTableModeUi();

  // Vuốt sang trái trên thanh menu di động để đóng mượt mà
  var sb = document.getElementById('mainSidebar');
  if (sb) {
    var touchStartX = 0;
    var touchStartY = 0;
    sb.addEventListener('touchstart', function (ev) {
      if (!ev.touches || !ev.touches[0]) return;
      touchStartX = ev.touches[0].clientX;
      touchStartY = ev.touches[0].clientY;
    }, { passive: true });
    sb.addEventListener('touchend', function (ev) {
      if (!ev.changedTouches || !ev.changedTouches[0]) return;
      var dx = ev.changedTouches[0].clientX - touchStartX;
      var dy = Math.abs(ev.changedTouches[0].clientY - touchStartY);
      if (dx < -55 && dy < 45 && window.innerWidth < 1024) {
        toggleMobileSidebar(false);
      }
    }, { passive: true });
  }

  // Tự động khôi phục khóa cuộn và căn chỉnh lại biểu đồ khi xoay ngang/dọc điện thoại
  var handleViewportChange = function handleViewportChange() {
    if (window.innerWidth >= 1024) {
      document.body.style.overflow = '';
    }
    if (APP && APP.charts) {
      ['scores', 'gender', 'budget'].forEach(function (ck) {
        if (APP.charts[ck] && typeof APP.charts[ck].resize === 'function') {
          try { APP.charts[ck].resize(); } catch (e) {}
        }
      });
    }
  };
  window.addEventListener('orientationchange', function () {
    setTimeout(handleViewportChange, 180);
  });
  window.addEventListener('resize', function () {
    debouncedUiSearch('vp_resize', handleViewportChange, 180);
  });
}

function bootApp() {
  var defaultImgEl = document.getElementById('mainHeroImage');
  if (defaultImgEl && defaultImgEl.getAttribute('src')) {
    window.__DEFAULT_HERO_SRC__ = defaultImgEl.getAttribute('src');
  }
  initMobileEnhancements_();
  var restoredSession = loadPersistedAuthSession_();
  var restoredCache = restoredSession ? loadCachedScopedDb_(restoredSession.user) : null;
  if (restoredCache && restoredCache.db) {
    DB = ensureV42CampAndUiSchema(restoredCache.db);
    APP.gasDbLoaded = true;
    captureServerDbSnapshot(DB);
  } else {
    DB = loadDbFromStorage();
  }
  applyUiCustomizationToDom();
  if (restoredCache && typeof restoredCache.mailQuota === 'number' && restoredCache.mailQuota >= 0) {
    updateAllMailQuotaBadges(restoredCache.mailQuota);
  }
  if (restoredSession && restoredSession.user) {
    if (restoredSession.campSpecsSub) APP.campSpecsSub = restoredSession.campSpecsSub;
    if (restoredSession.rewardsPillar) APP.rewardsPillar = restoredSession.rewardsPillar;
    if (restoredSession.orgSubTab) APP.orgSubTab = restoredSession.orgSubTab;
    setLoggedInUser(restoredSession.user, {
      isSessionRestore: true,
      keepStorageMode: true,
      preferredTab: restoredSession.activeTab || (isCamperRoleUser(restoredSession.user) ? 'portal' : 'dashboard')
    });
  } else {
    try { document.documentElement.classList.remove('tx-has-saved-session'); } catch (e0) {}
    renderMobileBottomNav();
  }
  refreshLiveMailQuota(true);
  startTimers();
  refreshIcons();
  if (typeof window !== 'undefined' && !window.__TX2027_ONLINE_RESUME_BOUND__) {
    window.__TX2027_ONLINE_RESUME_BOUND__ = true;
    window.addEventListener('online', function () {
      if (APP.user && isGasRuntime()) {
        var curSaved = loadPersistedAuthSession_();
        if (curSaved) resumeSavedSessionFromServer_(curSaved);
      }
    });
  }
  var bindEnter = function bindEnter(id, fn) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        fn();
      }
    });
  };
  bindEnter('gateStudentEmail', gateRequestOtp);
  bindEnter('gateOtpInput', gateVerifyOtp);
  bindEnter('gateStaffUser', function () {
    var p = document.getElementById('gateStaffPass');
    if (p) p.focus();
  });
  bindEnter('gateStaffPass', gateStaffLogin);
  var infoEl = document.getElementById('gateRuntimeInfo');
  if (isGasRuntime()) {
    var demoShortcut = document.getElementById('gatePreviewShortcut');
    var demoHdr = document.getElementById('demoRoleHeaderWrap');
    var demoSb = document.getElementById('demoRoleSidebarWrap');
    if (demoShortcut) demoShortcut.classList.add('hidden');
    if (demoHdr) {
      demoHdr.classList.add('hidden');
      demoHdr.classList.remove('xl:flex');
    }
    if (demoSb) demoSb.classList.add('hidden');
    var sbBtn = document.getElementById('btnScopeSwitchAdmin');
    if (sbBtn) sbBtn.classList.add('hidden');
    if (infoEl) infoEl.innerText = 'Đang kết nối hệ thống Ký túc xá...';
    if (restoredSession && restoredSession.user) {
      setTimeout(function () {
        resumeSavedSessionFromServer_(restoredSession);
      }, 40);
    }
    setTimeout(function () {
      if (APP.user || APP.authBusy) return;
      try {
        google.script.run.withSuccessHandler(function (info) {
          if (APP.user) return;
          if (info && info.success) {
            if (infoEl) infoEl.innerText = 'Đã kết nối hệ thống Ký túc xá';
            if (info.uiConfig) applyUiCustomizationToDom(info.uiConfig);
            if (info.isRegisteredStudent && info.googleEmail) {
              var emInp = document.getElementById('gateStudentEmail');
              if (emInp && !emInp.value) emInp.value = info.googleEmail;
            }
          } else {
            if (infoEl) infoEl.innerText = 'Chú ý: ' + (info && info.error ? info.error : 'Hãy chạy hàm capQuyenHeThong trong Code.gs để cấp quyền');
          }
        }).withFailureHandler(function (err) {
          if (!APP.user && infoEl) infoEl.innerText = 'Lỗi kết nối Script: ' + (err && err.message ? err.message : err);
        }).getGoogleSessionInfo();
      } catch (e) {}
    }, 120);
  } else {
    var isLocalPreview = !window.location.hostname || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.protocol === 'file:';
    if (infoEl) {
      if (!isLocalPreview) {
        infoEl.innerHTML = 'Chưa cấu hình Link API Apps Script • <button type="button" onclick="window.promptConfigureGasApiUrl && window.promptConfigureGasApiUrl()" class="underline font-semibold text-red-700 hover:text-red-800">Bấm vào đây để dán Link /exec</button> (hoặc sửa GAS_API_URL trong app.js)';
      } else {
        infoEl.innerText = 'Chế độ Xem trước Trình duyệt • Hãy dán GAS_API_URL trong app.js để kết nối Google Sheets';
      }
    }
  }
}
Object.assign(window, {
  setAttendanceSubFilter: setAttendanceSubFilter,
  onChangeNewAttCatModal: onChangeNewAttCatModal,
  clearFilteredAttendance: clearFilteredAttendance,
  toggleMobileSidebar: toggleMobileSidebar,
  quickSwitchRole: quickSwitchRole,
  openMailDrawer: openMailDrawer,
  closeMailDrawer: closeMailDrawer,
  triggerSyncData: triggerSyncData,
  openAuthModal: openAuthModal,
  doLogoutApp: doLogoutApp,
  switchGateTab: switchGateTab,
  gateBackToEmail: gateBackToEmail,
  gateLoginGoogleSession: gateLoginGoogleSession,
  gateRequestOtp: gateRequestOtp,
  gateVerifyOtp: gateVerifyOtp,
  gateStaffLogin: gateStaffLogin,
  switchTab: switchTab,
  celebrateTop1: celebrateTop1,
  renderDashboard: renderDashboard,
  exportToanDoanExcel: exportToanDoanExcel,
  renderStudentPortal: renderStudentPortal,
  studentSaveNewSize: studentSaveNewSize,
  studentCancelReg: studentCancelReg,
  studentRegisterCamp: studentRegisterCamp,
  renderShirtRegModule: renderShirtRegModule,
  onChangePreviewShirtCamper: onChangePreviewShirtCamper,
  selectShirtSizeCard: selectShirtSizeCard,
  autoSuggestShirtSizeByBody: autoSuggestShirtSizeByBody,
  submitMyShirtRegistration: submitMyShirtRegistration,
  openAdminQuickShirtModal: openAdminQuickShirtModal,
  saveAdminQuickShirtModal: saveAdminQuickShirtModal,
  exportShirtRegSheetExcel: exportShirtRegSheetExcel,
  setCampsViewMode: setCampsViewMode,
  saveAllCampStaffingBatch: saveAllCampStaffingBatch,
  exportCampStaffingExcel: exportCampStaffingExcel,
  exportAllCampsMultiSheetExcel: exportAllCampsMultiSheetExcel,
  inspectCampDetail: inspectCampDetail,
  openCampEthnicDrawModal: openCampEthnicDrawModal,
  randomDrawEthnicCostumesForCamps: randomDrawEthnicCostumesForCamps,
  saveCampEthnicDrawModal: saveCampEthnicDrawModal,
  openEditCampModal: openEditCampModal,
  saveEditedCamp: saveEditedCamp,
  exportSingleCampExcel: exportSingleCampExcel,
  switchScheduleSubView: switchScheduleSubView,
  renderRulesCards: renderRulesCards,
  applyDraft2027ScheduleConfirm: applyDraft2027ScheduleConfirm,
  renderSchedule: renderSchedule,
  openScheduleModal: openScheduleModal,
  updateScheduleState: updateScheduleState,
  saveScheduleModal: saveScheduleModal,
  deleteScheduleItem: deleteScheduleItem,
  saveCurrentScoringTab: saveCurrentScoringTab,
  switchScoringSubTab: switchScoringSubTab,
  fillQuickAwardScale: fillQuickAwardScale,
  autoConvertBgkToAwards: autoConvertBgkToAwards,
  switchShirtDrawSub: switchShirtDrawSub,
  addShirtSize: addShirtSize,
  removeShirtSize: removeShirtSize,
  saveShirtColors: saveShirtColors,
  exportShirtsExcel: exportShirtsExcel,
  animateLuckyDraw: animateLuckyDraw,
  saveBocThamTable: saveBocThamTable,
  exportBocThamExcel: exportBocThamExcel,
  switchKeoCoSub: switchKeoCoSub,
  exportKeoCoExcel: exportKeoCoExcel,
  saveKeoCoRules: saveKeoCoRules,
  renderKeoCoModule: renderKeoCoModule,
  saveKeoCoWeightsBatch: saveKeoCoWeightsBatch,
  pickKcStudent: pickKcStudent,
  addKeoCoAthlete: addKeoCoAthlete,
  updateLiveKcSum: updateLiveKcSum,
  removeKeoCoAthlete: removeKeoCoAthlete,
  switchCheckinSub: switchCheckinSub,
  renderCheckinModule: renderCheckinModule,
  markAllPresentFiltered: markAllPresentFiltered,
  setAttendanceStatus: setAttendanceStatus,
  switchEvalTab: switchEvalTab,
  exportEvaluationExcel: exportEvaluationExcel,
  populateEvalStudentPicker: populateEvalStudentPicker,
  applyEvalStudent: applyEvalStudent,
  updateEvalLiveSum: updateEvalLiveSum,
  saveEvaluationRecord: saveEvaluationRecord,
  printSingleCertificate: printSingleCertificate,
  deleteEvaluation: deleteEvaluation,
  togglePortalOpen: togglePortalOpen,
  openStudentMasterModal: openStudentMasterModal,
  openBulkImportModal: openBulkImportModal,
  saveDeadlines: saveDeadlines,
  switchStudentsSub: switchStudentsSub,
  renderStudentsModule: renderStudentsModule,
  resendBulkEmails: resendBulkEmails,
  exportFilteredRegsExcel: exportFilteredRegsExcel,
  exportFilteredRegsCSV: exportFilteredRegsCSV,
  exportMasterStudentsExcel: exportMasterStudentsExcel,
  triggerSyncDsdkCampList: triggerSyncDsdkCampList,
  triggerSyncPreRegFromServer: triggerSyncPreRegFromServer,
  downloadPreRegTemplateExcel: downloadPreRegTemplateExcel,
  handleUploadPreRegExcel: handleUploadPreRegExcel,
  processPastePreRegCampers: processPastePreRegCampers,
  resendOneEmail: resendOneEmail,
  removeRegByAdmin: removeRegByAdmin,
  saveStudentMasterModal: saveStudentMasterModal,
  processBulkStudentsImport: processBulkStudentsImport,
  openBudgetModal: openBudgetModal,
  exportBudgetExcel: exportBudgetExcel,
  saveBudgetModal: saveBudgetModal,
  openTaskModal: openTaskModal,
  saveNewTaskModal: saveNewTaskModal,
  updateTaskPercent: updateTaskPercent,
  triggerWindowPrint: triggerWindowPrint,
  previewNd30Doc: previewNd30Doc,
  exportSystemJson: exportSystemJson,
  importSystemJson: importSystemJson,
  loadRichDemoDataConfirm: loadRichDemoDataConfirm,
  resetBlankProductionConfirm: resetBlankProductionConfirm,
  saveGeneralConfig: saveGeneralConfig,
  savePermMatrix: savePermMatrix,
  openUserAccountModal: openUserAccountModal,
  saveUserAccountModal: saveUserAccountModal,
  onChangeUaRoleScopeHint: onChangeUaRoleScopeHint,
  toggleUaAllCampsCheckbox: toggleUaAllCampsCheckbox,
  autoSyncStaffUsersFromCamps: autoSyncStaffUsersFromCamps,
  renderAdminUsersTable: renderAdminUsersTable,
  autoFillUaEmailFromSv: autoFillUaEmailFromSv,
  sendSingleStaffAccountMail: sendSingleStaffAccountMail,
  confirmSendSingleStaffMail: confirmSendSingleStaffMail,
  openBulkSendStaffMailModal: openBulkSendStaffMailModal,
  toggleBulkStaffSelectAll: toggleBulkStaffSelectAll,
  updateInlineStaffUserEmail: updateInlineStaffUserEmail,
  updateBulkStaffSelectedCount: updateBulkStaffSelectedCount,
  renderBulkStaffMailPreviewList: renderBulkStaffMailPreviewList,
  executeSendStaffAccountEmails: executeSendStaffAccountEmails,
  closeModal: closeModal,
  runConfirmedAction: runConfirmedAction,
  toggleAuthModalPane: toggleAuthModalPane,
  fillOtpEmail: fillOtpEmail,
  sendStudentOtpModal: sendStudentOtpModal,
  verifyStudentOtpModal: verifyStudentOtpModal,
  loginStaffModal: loginStaffModal,
  resolveMatrixStaffByMssv: resolveMatrixStaffByMssv,
  renderModalFieldHint: renderModalFieldHint,
  resolveModalStaffInput: resolveModalStaffInput,
  openInlineStaffPicker: openInlineStaffPicker,
  setInlinePickerSource: setInlinePickerSource,
  renderInlineStaffPickerList: renderInlineStaffPickerList,
  pickInlineStaffValue: pickInlineStaffValue,
  openQuickRoleByMssvModal: openQuickRoleByMssvModal,
  setQuickRoleSource: setQuickRoleSource,
  selectQuickRoleCandidate: selectQuickRoleCandidate,
  renderQuickRoleModalState: renderQuickRoleModalState,
  submitQuickRoleByMssv: submitQuickRoleByMssv,
  triggerSyncDataSvFromServer: triggerSyncDataSvFromServer,
  openAdminRegisterCamperModal: openAdminRegisterCamperModal,
  switchAdminRegMode: switchAdminRegMode,
  pickAdminRegSuggestion: pickAdminRegSuggestion,
  renderAdminRegLookupState: renderAdminRegLookupState,
  renderAdminBatchPreview: renderAdminBatchPreview,
  submitAdminRegisterCamper: submitAdminRegisterCamper,
  switchCampSpecsSub: switchCampSpecsSub,
  renderCampSpecsModule: renderCampSpecsModule,
  selectAttendanceSession: selectAttendanceSession,
  fillAttMenuPreset: fillAttMenuPreset,
  openCreateAttendanceMenuModal: openCreateAttendanceMenuModal,
  saveNewAttendanceMenuModal: saveNewAttendanceMenuModal,
  openEditAttendanceMenuModal: openEditAttendanceMenuModal,
  saveEditedAttendanceMenu: saveEditedAttendanceMenu,
  deleteCurrentAttendanceMenu: deleteCurrentAttendanceMenu,
  exportAttendanceExcel: exportAttendanceExcel,
  switchRewardsPillar: switchRewardsPillar,
  switchOrgSubTab: switchOrgSubTab,
  switchAttendanceCategory: switchAttendanceCategory,
  pickAttCampCard: pickAttCampCard,
  saveAttendanceNote: saveAttendanceNote,
  confirmCampLeaderAttendance: confirmCampLeaderAttendance,
  handleUploadCustomHeroImage: handleUploadCustomHeroImage,
  previewCustomHeroUrlInput: previewCustomHeroUrlInput,
  clearCustomHeroImage: clearCustomHeroImage,
  saveUiCustomizationConfig: saveUiCustomizationConfig,
  resetUiCustomizationDefault: resetUiCustomizationDefault,
  openShirtMailCenter: openShirtMailCenter,
  switchShirtMailMode: switchShirtMailMode,
  onChangeShirtMailFilters: onChangeShirtMailFilters,
  renderShirtMailModule: renderShirtMailModule,
  renderShirtMailRecipientsTable: renderShirtMailRecipientsTable,
  renderShirtMailPreviewCard: renderShirtMailPreviewCard,
  toggleSelectAllShirtMail: toggleSelectAllShirtMail,
  updateShirtMailSelectedCount: updateShirtMailSelectedCount,
  updateInlineCamperEmailForMail: updateInlineCamperEmailForMail,
  confirmAndSendShirtSizeEmails: confirmAndSendShirtSizeEmails,
  sendSingleCamperShirtMail: sendSingleCamperShirtMail,
  applyWholeMeetingPreset: applyWholeMeetingPreset,
  renderWholeMeetingModule: renderWholeMeetingModule,
  renderWholeMeetingRecipientsTable: renderWholeMeetingRecipientsTable,
  renderWholeMeetingPreview: renderWholeMeetingPreview,
  toggleSelectAllWholeMeet: toggleSelectAllWholeMeet,
  updateWholeMeetSelectedCount: updateWholeMeetSelectedCount,
  updateInlineMeetingRecipientEmail: updateInlineMeetingRecipientEmail,
  confirmAndSendWholeMeetingEmails: confirmAndSendWholeMeetingEmails,
  applySubMeetingPreset: applySubMeetingPreset,
  onChangeSubMeetingCamp: onChangeSubMeetingCamp,
  renderSubMeetingModule: renderSubMeetingModule,
  renderSubMeetingRecipientsTable: renderSubMeetingRecipientsTable,
  renderSubMeetingPreview: renderSubMeetingPreview,
  toggleSelectAllSubMeet: toggleSelectAllSubMeet,
  updateSubMeetSelectedCount: updateSubMeetSelectedCount,
  confirmAndSendSubMeetingEmails: confirmAndSendSubMeetingEmails,
  seedPreviewCampersForTesting: seedPreviewCampersForTesting
});

// =========================================================================
// MODULE V6.3: GỬI EMAIL ĐĂNG KÝ / NHẮC SIZE ÁO & THÔNG BÁO HỌP TRẠI
// =========================================================================
APP.shirtMailMode = 'remind';
var INLINE_MEETING_EMAIL_MAP = {};

function updateMailNavBadges() {
  var badgeShirt = document.getElementById('navBadgeMailShirt');
  if (badgeShirt && DB && Array.isArray(DB.regs) && canSendShirtSizeMail()) {
    var scopeInfo = getMailScopedCampsInfo();
    var setAllowed = {};
    scopeInfo.codes.forEach(function (c) { setAllowed[c] = true; });
    var missingCnt = DB.regs.filter(function (r) {
      if (!scopeInfo.isGlobal && !setAllowed[r.MaTrai]) return false;
      return !getShirtRegRecordForCamper(r, DB) && !r.SizeAo;
    }).length;
    badgeShirt.innerText = missingCnt > 0 ? (missingCnt + ' chưa ĐK') : 'Đủ size';
    badgeShirt.className = 'text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ' +
      (missingCnt > 0 ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800');
  }

  var badgeSub = document.getElementById('navBadgeMailSubScope');
  if (badgeSub && canSendSubCampMeetingMail()) {
    var subInfo = getMailScopedCampsInfo();
    badgeSub.innerText = subInfo.isGlobal
      ? '15 trại'
      : (subInfo.codes.length ? subInfo.codes.join(',') : 'Chưa gán');
  }
}

function seedPreviewCampersForTesting() {
  if (isGasRuntime()) return;
  var sampleCampers = [
    { MSSV: '49.01.104.101', HoTen: 'Nguyễn Minh Khang', GioiTinh: 'Nam', PhongO: 'A.201', NganhHoc: 'Sư phạm Toán học', SDT: '0901234101', Email: '4901104101@student.hcmue.edu.vn', MaTrai: 'TT01', SizeAo: '' },
    { MSSV: '49.01.601.102', HoTen: 'Trần Lê Bảo Châu', GioiTinh: 'Nữ', PhongO: 'B.305', NganhHoc: 'Sư phạm Ngữ văn', SDT: '0901234102', Email: '4901601102@student.hcmue.edu.vn', MaTrai: 'TT01', SizeAo: 'M' },
    { MSSV: '50.01.103.103', HoTen: 'Lê Hoàng Phúc', GioiTinh: 'Nam', PhongO: 'A.108', NganhHoc: 'Công nghệ thông tin', SDT: '0901234103', Email: '5001103103@student.hcmue.edu.vn', MaTrai: 'TT01', SizeAo: '' },
    { MSSV: '49.01.401.201', HoTen: 'Phạm Ngọc Phương Thảo', GioiTinh: 'Nữ', PhongO: 'B.412', NganhHoc: 'Sư phạm Tiếng Anh', SDT: '0901234201', Email: '4901401201@student.hcmue.edu.vn', MaTrai: 'TT02', SizeAo: '' },
    { MSSV: '50.01.201.202', HoTen: 'Đỗ Gia Hưng', GioiTinh: 'Nam', PhongO: 'A.310', NganhHoc: 'Sư phạm Vật lý', SDT: '0901234202', Email: '5001201202@student.hcmue.edu.vn', MaTrai: 'TT02', SizeAo: 'L' },
    { MSSV: '50.01.901.301', HoTen: 'Võ Thị Thanh Ngân', GioiTinh: 'Nữ', PhongO: 'C.204', NganhHoc: 'Giáo dục Tiểu học', SDT: '0901234301', Email: '5001901301@student.hcmue.edu.vn', MaTrai: 'TT03', SizeAo: '' }
  ];
  var t = nowVNStr();
  if (!Array.isArray(DB.students)) DB.students = [];
  if (!Array.isArray(DB.regs)) DB.regs = [];
  if (!Array.isArray(DB.shirtRegs)) DB.shirtRegs = [];
  sampleCampers.forEach(function (sc) {
    var mk = normMssvClient(sc.MSSV);
    if (!DB.students.some(function (s) { return normMssvClient(s.MSSV) === mk; })) {
      DB.students.push({
        Email: sc.Email, MSSV: sc.MSSV, HoTen: sc.HoTen, GioiTinh: sc.GioiTinh,
        PhongO: sc.PhongO, NganhHoc: sc.NganhHoc, LuotDoiTrai: 0, LuotDoiSize: 0,
        NgaySinh: '15/05/2006', SDT: sc.SDT, Lop: 'K49-K50', Khoa: sc.NganhHoc, GhiChu: 'Dữ liệu kiểm thử Xem trước'
      });
    }
    if (!DB.regs.some(function (r) { return normMssvClient(r.MSSV) === mk; })) {
      DB.regs.push({
        Email: sc.Email, MSSV: sc.MSSV, HoTen: sc.HoTen, GioiTinh: sc.GioiTinh,
        PhongO: sc.PhongO, NganhHoc: sc.NganhHoc, MaTrai: sc.MaTrai, ThoiGianDK: t,
        TrangThaiMail: 'Đã gửi', ThoiGianGuiMail: t, SizeAo: sc.SizeAo,
        SoLanDoiTrai: 0, SoLanDoiSize: 0, SDT: sc.SDT,
        TrangThaiMailSizeAo: 'Chưa gửi', ThoiGianGuiMailSizeAo: ''
      });
    }
    if (sc.SizeAo && !DB.shirtRegs.some(function (sr) { return normMssvClient(sr.MSSV) === mk; })) {
      var cObj = (DB.camps || []).find(function (c) { return c.MaTrai === sc.MaTrai; }) || {};
      DB.shirtRegs.push({
        MSSV: sc.MSSV, Email: sc.Email, HoTen: sc.HoTen, GioiTinh: sc.GioiTinh,
        SDT: sc.SDT, PhongO: sc.PhongO, MaTrai: sc.MaTrai, TenTrai: cObj.TenTrai || sc.MaTrai,
        MauAo: cObj.MauAo || '', SizeAo: sc.SizeAo, ThoiGianDKSize: t, SoLanDoiSize: 0,
        NguoiCapNhat: 'Trại sinh', GhiChu: ''
      });
    }
  });
  persistDb();
  renderCurrentAndGlobal();
  showToast('Đã nạp 6 Trại sinh mẫu (TT01, TT02, TT03) để kiểm thử gửi Email & lọc phân quyền!');
}

function buildSizeChartPreviewHtmlClient() {
  return '<div style="margin:12px 0;border:1px solid #fecaca;border-radius:10px;overflow:hidden;font-size:11.5px;">' +
    '<div style="background:#fef2f2;padding:7px 10px;font-weight:800;color:#991b1b;border-bottom:1px solid #fecaca;">📏 BẢNG THÔNG SỐ CHỌN SIZE ÁO ĐỒNG PHỤC CHUẨN</div>' +
    '<table style="width:100%;border-collapse:collapse;text-align:center;">' +
      '<tr style="background:#fff7ed;color:#7c2d12;font-weight:700;"><th style="padding:5px;border-bottom:1px solid #fed7aa;">Size</th><th style="padding:5px;border-bottom:1px solid #fed7aa;">Chiều cao</th><th style="padding:5px;border-bottom:1px solid #fed7aa;">Cân nặng</th></tr>' +
      '<tr><td style="padding:4px;font-weight:800;color:#b91c1c;">S</td><td style="padding:4px;">150 – 160 cm</td><td style="padding:4px;">40 – 45 kg</td></tr>' +
      '<tr style="background:#fafafa;"><td style="padding:4px;font-weight:800;color:#b91c1c;">M</td><td style="padding:4px;">160 – 165 cm</td><td style="padding:4px;">45 – 55 kg</td></tr>' +
      '<tr><td style="padding:4px;font-weight:800;color:#b91c1c;">L</td><td style="padding:4px;">165 – 170 cm</td><td style="padding:4px;">55 – 65 kg</td></tr>' +
      '<tr style="background:#fafafa;"><td style="padding:4px;font-weight:800;color:#b91c1c;">XL</td><td style="padding:4px;">165 – 170 cm</td><td style="padding:4px;">65 – 75 kg</td></tr>' +
      '<tr><td style="padding:4px;font-weight:800;color:#b91c1c;">XXL</td><td style="padding:4px;">175 – 185 cm</td><td style="padding:4px;">75 – 85 kg</td></tr>' +
    '</table>' +
  '</div>';
}

// -------------------------------------------------------------------------
// 1. GỬI MAIL ĐĂNG KÝ SIZE ÁO & GỬI MAIL NHẮC ĐĂNG KÝ SIZE ÁO
// -------------------------------------------------------------------------
function openShirtMailCenter(mode) {
  if (!canSendShirtSizeMail()) {
    showToast('Tính năng này chỉ dành cho Admin và Ban Tổ chức!', 'error');
    return;
  }
  APP.shirtMailMode = mode === 'invite' ? 'invite' : 'remind';
  var flt = document.getElementById('selMailShirtFilter');
  if (flt) flt.value = APP.shirtMailMode === 'remind' ? 'missing_any' : 'all';
  var srcCamp = document.getElementById('fltShirtRegCamp');
  if (srcCamp && srcCamp.value && srcCamp.value !== '__NONE__') {
    APP.preferredShirtMailCamp = srcCamp.value;
  }
  switchTab('mailshirt');
}

function switchShirtMailMode(mode) {
  APP.shirtMailMode = mode === 'invite' ? 'invite' : 'remind';
  var flt = document.getElementById('selMailShirtFilter');
  if (flt) {
    flt.value = APP.shirtMailMode === 'remind' ? 'missing_any' : 'all';
  }
  renderShirtMailModule();
}

function onChangeShirtMailFilters() {
  renderShirtMailRecipientsTable();
  renderShirtMailPreviewCard();
}

function populateScopedCampSelect_(selectEl, scopeInfo, allowAllWhenMulti, preferredVal) {
  if (!selectEl) return '';
  var prev = preferredVal !== undefined && preferredVal !== null ? preferredVal : selectEl.value;
  if (scopeInfo.isGlobal) {
    selectEl.innerHTML = '<option value="ALL">Tất cả 15 Tiểu trại</option>' +
      scopeInfo.camps.map(function (c) {
        return '<option value="' + esc(c.MaTrai) + '"' + (c.MaTrai === prev ? ' selected' : '') + '>' + esc(c.TenTrai) + '</option>';
      }).join('');
    if (prev && (prev === 'ALL' || scopeInfo.codes.indexOf(prev) !== -1)) {
      selectEl.value = prev;
    } else {
      selectEl.value = 'ALL';
    }
  } else {
    if (scopeInfo.camps.length === 0) {
      selectEl.innerHTML = '<option value="__NONE__">Chưa được phân công Tiểu trại phụ trách</option>';
      selectEl.value = '__NONE__';
    } else if (scopeInfo.camps.length === 1 || !allowAllWhenMulti) {
      selectEl.innerHTML = scopeInfo.camps.map(function (c) {
        return '<option value="' + esc(c.MaTrai) + '"' + (c.MaTrai === prev ? ' selected' : '') + '>' + esc(c.TenTrai) + ' (Trại phụ trách)</option>';
      }).join('');
      if (prev && scopeInfo.codes.indexOf(prev) !== -1) selectEl.value = prev;
      else selectEl.value = scopeInfo.camps[0].MaTrai;
    } else {
      selectEl.innerHTML = '<option value="ALL">Tất cả Tiểu trại phụ trách (' + scopeInfo.camps.length + ' trại)</option>' +
        scopeInfo.camps.map(function (c) {
          return '<option value="' + esc(c.MaTrai) + '"' + (c.MaTrai === prev ? ' selected' : '') + '>' + esc(c.TenTrai) + '</option>';
        }).join('');
      if (prev && (prev === 'ALL' || scopeInfo.codes.indexOf(prev) !== -1)) selectEl.value = prev;
      else selectEl.value = 'ALL';
    }
  }
  return selectEl.value;
}

function renderShirtMailModule() {
  if (!canSendShirtSizeMail()) return;
  syncClientShirtRegsToMainRegs(DB);
  var mode = APP.shirtMailMode === 'invite' ? 'invite' : 'remind';
  var scopeInfo = getMailScopedCampsInfo();
  var allowedSet = {};
  scopeInfo.codes.forEach(function (mc) { allowedSet[mc] = true; });

  var btnInv = document.getElementById('btnMailShirtModeInvite');
  var btnRem = document.getElementById('btnMailShirtModeRemind');
  if (btnInv) {
    btnInv.className = 'px-3.5 py-2 rounded-lg transition inline-flex items-center gap-1.5 ' +
      (mode === 'invite' ? 'bg-rose-700 text-white shadow-xs' : 'bg-white text-slate-700 hover:text-rose-800');
  }
  if (btnRem) {
    btnRem.className = 'px-3.5 py-2 rounded-lg transition inline-flex items-center gap-1.5 ' +
      (mode === 'remind' ? 'bg-red-700 text-white shadow-xs' : 'bg-white text-slate-700 hover:text-red-800');
  }

  var permBanner = document.getElementById('lblMailShirtPermBanner');
  if (permBanner) {
    if (scopeInfo.isGlobal) {
      permBanner.innerHTML = 'Quyền điều phối <b>' + esc(APP.user && APP.user.roleName || 'Admin / Thường trực BTC') + '</b>: Hiển thị và gửi thông báo đăng ký / nhắc đăng ký <b>Size áo - Thẻ trại (kèm tải Ảnh chân dung)</b> cho <b>toàn bộ 15 Tiểu trại</b>.';
    } else {
      var campNames = scopeInfo.camps.map(function (c) { return c.TenTrai; }).join(', ') || 'Chưa gán Tiểu trại';
      permBanner.innerHTML = 'Phân quyền <b>Thành viên Ban Tổ chức</b>: Bạn đang phụ trách <b>' + esc(campNames) + '</b> — hệ thống chỉ hiển thị và gửi Email cho đúng Tiểu trại bạn phụ trách.';
    }
  }

  var selCamp = document.getElementById('selMailShirtCamp');
  var pref = APP.preferredShirtMailCamp || (selCamp ? selCamp.value : '');
  APP.preferredShirtMailCamp = '';
  populateScopedCampSelect_(selCamp, scopeInfo, true, pref);

  var dlInp = document.getElementById('inpMailShirtDeadline');
  if (dlInp && !dlInp.value) {
    dlInp.value = (DB.config && DB.config.HanDangKySizeAo) || '23g59 ngày 22/12/2026';
  }
  var urlInp = document.getElementById('inpMailShirtWebUrl');
  if (urlInp && !urlInp.value) {
    urlInp.value = getDefaultWebAppLoginUrl();
  }

  var scopedRegs = (DB.regs || []).filter(function (r) {
    return scopeInfo.isGlobal ? true : !!allowedSet[r.MaTrai];
  });
  var doneBothCnt = 0;
  var missSizeCnt = 0;
  var missPhotoCnt = 0;
  scopedRegs.forEach(function (r) {
    var sr = getShirtRegRecordForCamper(r, DB);
    var hasSz = !!(sr && sr.SizeAo) || !!r.SizeAo;
    var hasPh = !!getCamperPortraitUrl(sr || r, DB);
    if (hasSz && hasPh) doneBothCnt++;
    if (!hasSz) missSizeCnt++;
    if (!hasPh) missPhotoCnt++;
  });
  var missingAnyCnt = scopedRegs.length - doneBothCnt;
  var sentCnt = scopedRegs.filter(function (r) { return String(r.TrangThaiMailSizeAo || '').indexOf('Đã ') === 0; }).length;

  var setTxt = function setTxt(id, v) { var el = document.getElementById(id); if (el) el.innerText = v; };
  setTxt('kpiMailShirtTotal', scopedRegs.length);
  setTxt('kpiMailShirtDone', doneBothCnt);
  setTxt('kpiMailShirtMissing', missingAnyCnt);
  setTxt('kpiMailShirtSent', sentCnt);
  setTxt('lblMailShirtScopeSub', scopeInfo.isGlobal ? 'Toàn bộ 15 Tiểu trại' : ('Phạm vi: ' + (scopeInfo.codes.join(', ') || 'Chưa gán')));
  setTxt('lblMailShirtMissingSub', 'Thiếu Size: ' + missSizeCnt + ' • Thiếu Ảnh: ' + missPhotoCnt);

  var badgeNav = document.getElementById('navBadgeMailShirt');
  if (badgeNav) badgeNav.innerText = String(missingAnyCnt);

  setTxt('lblBtnExecSendShirtMail', mode === 'remind' ? 'Gửi Mail nhắc Size áo - Thẻ trại' : 'Gửi Mail ĐK Size áo - Thẻ trại');
  var badgePrev = document.getElementById('badgeMailShirtPreviewMode');
  if (badgePrev) {
    badgePrev.innerText = mode === 'remind' ? 'Chế độ: Nhắc Size & Ảnh thẻ' : 'Chế độ: Mời ĐK Size & Ảnh thẻ';
    badgePrev.className = 'text-[10px] px-2 py-0.5 rounded-full font-extrabold ' +
      (mode === 'remind' ? 'bg-amber-100 text-amber-900' : 'bg-rose-100 text-rose-800');
  }

  renderShirtMailRecipientsTable();
  renderShirtMailPreviewCard();
  refreshIcons();
}

function getFilteredShirtMailCampers_() {
  var scopeInfo = getMailScopedCampsInfo();
  var allowedSet = {};
  scopeInfo.codes.forEach(function (mc) { allowedSet[mc] = true; });
  var selCampEl = document.getElementById('selMailShirtCamp');
  var campVal = selCampEl ? selCampEl.value : 'ALL';
  if (campVal === '__NONE__') return [];

  var fltEl = document.getElementById('selMailShirtFilter');
  var fltVal = fltEl ? fltEl.value : (APP.shirtMailMode === 'remind' ? 'missing_any' : 'all');
  var qEl = document.getElementById('inpMailShirtSearch');
  var q = String(qEl ? qEl.value : '').trim().toLowerCase();

  return (DB.regs || []).filter(function (r) {
    if (!scopeInfo.isGlobal && !allowedSet[r.MaTrai]) return false;
    if (campVal && campVal !== 'ALL' && r.MaTrai !== campVal) return false;
    var sr = getShirtRegRecordForCamper(r, DB);
    var hasSz = !!(sr && sr.SizeAo) || !!r.SizeAo;
    var hasPh = !!getCamperPortraitUrl(sr || r, DB);
    var apStMail = getPortraitApprovalInfo_(sr || r, DB).status;
    var isRejectedPh = hasPh && apStMail === 'Yêu cầu tải lại';
    var doneBoth = hasSz && hasPh && !isRejectedPh;
    if (fltVal === 'missing_any' && doneBoth) return false;
    if (fltVal === 'missing_size' && hasSz) return false;
    if (fltVal === 'missing_photo' && hasPh) return false;
    if (fltVal === 'rejected_photo' && !isRejectedPh) return false;
    if (fltVal === 'done_size' && !doneBoth) return false;
    if (fltVal === 'unsent_mail' && String(r.TrangThaiMailSizeAo || '').indexOf('Đã ') === 0) return false;
    if (q) {
      var hay = (r.MSSV + ' ' + normMssvClient(r.MSSV) + ' ' + r.HoTen + ' ' + (r.Email || '') + ' ' + (r.PhongO || '') + ' ' + r.MaTrai).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });
}

function renderShirtMailRecipientsTable() {
  var tb = document.getElementById('tbodyMailShirtRecipients');
  if (!tb) return;
  var list = getFilteredShirtMailCampers_();
  var campMap = {};
  (DB.camps || []).forEach(function (c) { campMap[c.MaTrai] = c; });

  if (!list.length) {
    var emptyHelper = (!isGasRuntime() && (!DB.regs || DB.regs.length === 0))
      ? '<div class="mt-2"><button type="button" onclick="seedPreviewCampersForTesting()" class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-red-950 font-extrabold text-xs">⚡ Nạp nhanh 6 Trại sinh mẫu để kiểm thử gửi Mail</button></div>'
      : '';
    tb.innerHTML = '<tr><td colspan="7" class="py-8 text-center text-stone-400">' +
      'Không có Trại sinh nào khớp bộ lọc trong phạm vi Tiểu trại hiện tại.' + emptyHelper +
      '</td></tr>';
    updateShirtMailSelectedCount();
    return;
  }

  var mode = APP.shirtMailMode === 'invite' ? 'invite' : 'remind';
  tb.innerHTML = list.map(function (r) {
    var cObj = campMap[r.MaTrai] || {};
    var sr = getShirtRegRecordForCamper(r, DB);
    var curSize = (sr && sr.SizeAo) || r.SizeAo || '';
    var hasPh = !!getCamperPortraitUrl(sr || r, DB);
    var doneBoth = !!(curSize && hasPh);
    var keyId = r.MSSV || r.Email;
    var hasEm = isValidEmailClient(r.Email);
    var canCheck = hasEm && !(mode === 'remind' && doneBoth);
    var stMail = String(r.TrangThaiMailSizeAo || 'Chưa gửi');
    var sentOk = stMail.indexOf('Đã ') === 0;

    return '<tr class="hover:bg-stone-50">' +
      '<td data-label="Chọn gửi" class="py-2 px-2.5 text-center">' +
        '<input type="checkbox" name="chkShirtMailRow" value="' + esc(keyId) + '" ' + (canCheck ? 'checked' : 'disabled') + ' onchange="updateShirtMailSelectedCount()" class="w-4 h-4 accent-red-700">' +
      '</td>' +
      '<td data-label="Tiểu trại" class="py-2 px-2.5 whitespace-nowrap">' +
        '<span class="px-2 py-0.5 rounded text-white font-extrabold text-[10px]" style="background:' + esc(cObj.MaMauAo || '#b91c1c') + '">' + esc(r.MaTrai) + '</span>' +
      '</td>' +
      '<td data-label="Trại sinh" class="py-2 px-2.5">' +
        '<div><div class="font-bold text-slate-900">' + esc(r.HoTen) + '</div>' +
        '<div class="text-[11px] text-stone-500">' + esc(r.MSSV) + (r.PhongO ? (' • Phòng ' + esc(r.PhongO)) : '') + '</div></div>' +
      '</td>' +
      '<td data-label="Size & Ảnh thẻ" class="py-2 px-2.5 text-center">' +
        '<div class="inline-flex items-center gap-1 flex-wrap justify-end sm:justify-center">' +
          (curSize
            ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-[10px]">Size ' + esc(curSize) + '</span>'
            : '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-red-800 font-extrabold text-[10px]">Thiếu Size</span>') +
          (hasPh
            ? '<span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-extrabold text-[10px]">✓ Có ảnh</span>'
            : '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-extrabold text-[10px]">Thiếu ảnh</span>') +
        '</div>' +
      '</td>' +
      '<td data-label="Email nhận thông báo" class="py-2 px-2.5 mob-full-row">' +
        '<input type="email" value="' + esc(r.Email || '') + '" onchange="updateInlineCamperEmailForMail(\'' + esc(keyId) + '\', this.value)" placeholder="Nhập email sinh viên..." class="w-full sm:min-w-[175px] border ' + (hasEm ? 'border-stone-300 bg-white' : 'border-amber-400 bg-amber-50') + ' rounded-lg px-2.5 py-1.5 sm:py-1 text-[11px] font-semibold">' +
      '</td>' +
      '<td data-label="TT Mail" class="py-2 px-2.5 text-center whitespace-nowrap">' +
        (sentOk
          ? '<div><div class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold text-[10px] inline-block">' + esc(stMail) + '</div><div class="text-[10px] text-stone-400">' + esc(r.ThoiGianGuiMailSizeAo || '') + '</div></div>'
          : '<span class="text-[11px] text-stone-400">Chưa gửi</span>') +
      '</td>' +
      '<td data-label="Gửi lẻ" class="py-2 px-2.5 text-center whitespace-nowrap">' +
        '<button type="button" onclick="sendSingleCamperShirtMail(\'' + esc(keyId) + '\', \'' + mode + '\')" class="px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-bold text-[11px]">Gửi</button>' +
      '</td>' +
    '</tr>';
  }).join('');
  updateShirtMailSelectedCount();
}

function toggleSelectAllShirtMail(checked) {
  document.querySelectorAll('input[name="chkShirtMailRow"]').forEach(function (cb) {
    if (!cb.disabled) cb.checked = !!checked;
  });
  updateShirtMailSelectedCount();
}

function updateShirtMailSelectedCount() {
  var cbs = Array.from(document.querySelectorAll('input[name="chkShirtMailRow"]'));
  var sel = cbs.filter(function (cb) { return cb.checked && !cb.disabled; }).length;
  var lbl = document.getElementById('lblMailShirtSelectedCnt');
  if (lbl) lbl.innerText = 'Đã chọn gửi: ' + sel + ' / ' + cbs.length + ' TS';
}

function updateInlineCamperEmailForMail(keyId, newEmail) {
  var em = String(newEmail || '').trim().toLowerCase();
  var nk = normMssvClient(keyId);
  var rec = (DB.regs || []).find(function (r) {
    return (nk && normMssvClient(r.MSSV) === nk) || String(r.Email || '').toLowerCase() === String(keyId || '').toLowerCase();
  });
  if (rec) {
    rec.Email = em;
    persistDb();
  }
  renderShirtMailRecipientsTable();
}

function renderShirtMailPreviewCard() {
  var box = document.getElementById('mailShirtLivePreviewBox');
  if (!box) return;
  var isRemind = APP.shirtMailMode !== 'invite';
  var scopeInfo = getMailScopedCampsInfo();
  var selCampEl = document.getElementById('selMailShirtCamp');
  var campCode = (selCampEl && selCampEl.value && selCampEl.value !== 'ALL' && selCampEl.value !== '__NONE__')
    ? selCampEl.value
    : (scopeInfo.camps[0] ? scopeInfo.camps[0].MaTrai : 'TT01');
  var cObj = (DB.camps || []).find(function (c) { return c.MaTrai === campCode; }) || { TenTrai: 'Tiểu trại 01 – Hoa Mai', MauAo: 'Đỏ tươi', MaMauAo: '#dc2626', LinkZalo: '' };

  var dl = String((document.getElementById('inpMailShirtDeadline') || {}).value || (DB.config && DB.config.HanDangKySizeAo) || 'Theo thông báo BTC').trim();
  var note = String((document.getElementById('inpMailShirtNote') || {}).value || '').trim();
  var url = String((document.getElementById('inpMailShirtWebUrl') || {}).value || '').trim();
  var tenHoiTrai = (DB.config && DB.config.TenHoiTrai) || 'HỘI TRẠI XUÂN ĐINH MÙI - NĂM 2027';

  var sampleList = getFilteredShirtMailCampers_();
  var sampleCamper = sampleList[0] || { HoTen: 'Nguyễn Văn A (Trại sinh)', MSSV: '49.01.104.xxx' };
  var sampleSr = sampleList[0] ? getShirtRegRecordForCamper(sampleList[0], DB) : null;
  var sampleSz = (sampleSr && sampleSr.SizeAo) || (sampleList[0] && sampleList[0].SizeAo) || '';
  var samplePh = sampleList[0] ? getCamperPortraitUrl(sampleSr || sampleList[0], DB) : '';

  box.innerHTML =
    '<div style="font-family:Segoe UI,Roboto,sans-serif;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;color:#1e293b;font-size:12.5px;">' +
      '<div style="background:' + (isRemind ? 'linear-gradient(135deg,#b45309,#dc2626)' : 'linear-gradient(135deg,#991b1b,#dc2626)') + ';padding:16px;text-align:center;color:#fff;">' +
        '<div style="font-size:10px;opacity:0.9;">KÝ TÚC XÁ TRƯỜNG ĐẠI HỌC SƯ PHẠM TP.HCM</div>' +
        '<div style="font-size:14px;font-weight:800;margin:4px 0;">' + (isRemind ? '⏰ NHẮC NHỞ: HOÀN TẤT ĐĂNG KÝ SIZE ÁO & ẢNH THẺ TRẠI' : '👕🪪 THÔNG BÁO ĐĂNG KÝ SIZE ÁO & GỬI ẢNH CHÂN DUNG THẺ TRẠI') + '</div>' +
        '<div style="font-size:11.5px;color:#fde68a;font-weight:700;">' + esc(tenHoiTrai) + '</div>' +
      '</div>' +
      '<div style="padding:16px;">' +
        '<p style="margin:0 0 8px;">Xin chào trại sinh <b>' + esc(sampleCamper.HoTen) + '</b> (' + esc(sampleCamper.MSSV) + '),</p>' +
        '<div style="background:#fff1f2;border:1px solid #fecdd3;border-radius:10px;padding:10px 12px;margin-bottom:10px;">' +
          '<div>Tiểu trại: <b style="color:#b91c1c;">' + esc(cObj.TenTrai) + '</b></div>' +
          '<div>Màu áo đồng phục: <b>' + esc(cObj.MauAo || 'Theo tiểu trại') + '</b></div>' +
          '<div>Hạn chót hoàn tất: <b style="color:#dc2626;">' + esc(dl) + '</b></div>' +
        '</div>' +
        (isRemind
          ? '<div style="background:#fffbeb;border:1.5px solid #f59e0b;border-radius:10px;padding:10px 12px;color:#92400e;margin-bottom:10px;line-height:1.55;">' +
              '<b>⚠️ Trạng thái hồ sơ tại mục "Đăng ký size áo - Thẻ trại":</b><br>' +
              '• Size áo đồng phục: ' + (sampleSz ? ('<b style="color:#15803d;">✓ Size ' + esc(sampleSz) + '</b>') : '<b style="color:#b91c1c;">CHƯA ĐĂNG KÝ</b>') + '<br>' +
              '• Ảnh chân dung Thẻ trại: ' + (samplePh ? '<b style="color:#15803d;">✓ Đã tải lên</b>' : '<b style="color:#b91c1c;">CHƯA TẢI ẢNH LÊN (3×4 / 4×6 rõ mặt)</b>') +
            '</div>'
          : '<div style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:10px;padding:10px 12px;color:#14532d;margin-bottom:10px;line-height:1.55;">' +
              '<b>📢 Hướng dẫn:</b> Mời bạn truy cập mục <b>Đăng ký size áo - Thẻ trại</b> trên Web App Hội trại để:<br>' +
              '1. Chọn <b>Size áo đồng phục</b> chính xác.<br>' +
              '2. Tải lên <b>01 file Ảnh chân dung rõ mặt</b> để in <b>Thẻ Trại Xuân 2027</b>.' +
            '</div>') +
        buildSizeChartPreviewHtmlClient() +
        (note ? ('<div style="background:#f8fafc;border-left:3px solid #dc2626;padding:8px 10px;border-radius:6px;margin:10px 0;"><b>📌 Ghi chú BTC:</b> ' + esc(note) + '</div>') : '') +
        '<div style="text-align:center;margin-top:12px;">' +
          '<span style="display:inline-block;background:#dc2626;color:#fff;font-weight:800;padding:8px 16px;border-radius:8px;font-size:11.5px;margin:3px;">👕📷 ĐĂNG KÝ SIZE ÁO - THẺ TRẠI NGAY' + (url ? '' : ' (kèm Link)') + '</span>' +
          (cObj.LinkZalo ? '<span style="display:inline-block;background:#0284c7;color:#fff;font-weight:700;padding:8px 14px;border-radius:8px;font-size:11.5px;margin:3px;">💬 NHÓM ZALO TRẠI</span>' : '') +
        '</div>' +
      '</div>' +
    '</div>';
}

function sendSingleCamperShirtMail(keyId, modeOverride) {
  if (!canSendShirtSizeMail()) {
    showToast('Tính năng này chỉ dành cho Admin và Ban Tổ chức!', 'error');
    return;
  }
  var nk = normMssvClient(keyId);
  var rec = (DB.regs || []).find(function (r) {
    return (nk && normMssvClient(r.MSSV) === nk) || String(r.Email || '').toLowerCase() === String(keyId || '').toLowerCase();
  });
  if (!rec) return;
  var scopeInfo = getMailScopedCampsInfo();
  if (!scopeInfo.isGlobal && scopeInfo.codes.indexOf(rec.MaTrai) === -1) {
    showToast('Bạn chỉ được phép gửi mail Size áo - Thẻ trại cho Tiểu trại mình phụ trách!', 'error');
    return;
  }
  if (!isValidEmailClient(rec.Email)) {
    showToast('Trại sinh ' + rec.HoTen + ' chưa có địa chỉ Email hợp lệ! Vui lòng nhập Email trên dòng tương ứng.', 'error');
    return;
  }
  var useMode = modeOverride === 'invite' ? 'invite' : 'remind';
  var sr = getShirtRegRecordForCamper(rec, DB);
  var hasBoth = !!(((sr && sr.SizeAo) || rec.SizeAo) && getCamperPortraitUrl(sr || rec, DB));
  if (useMode === 'remind' && hasBoth) {
    useMode = 'invite';
  }
  var actionLbl = useMode === 'remind' ? 'Email NHẮC đăng ký Size áo - Thẻ trại' : 'Email THÔNG BÁO đăng ký Size áo - Thẻ trại';
  askActionConfirm(
    'Xác nhận gửi ' + actionLbl,
    'Gửi <b>' + actionLbl + '</b> tới trại sinh <b>' + esc(rec.HoTen) + ' (' + esc(rec.MSSV) + ')</b> – Email: <b>' + esc(rec.Email) + '</b> (' + esc(rec.MaTrai) + ')?',
    'Gửi Email ngay',
    function () {
      dispatchShirtSizeEmailsRequest_([keyId], useMode, rec.MaTrai);
    }
  );
}

function confirmAndSendShirtSizeEmails() {
  if (!canSendShirtSizeMail()) {
    showToast('Tính năng này chỉ dành cho Admin và Ban Tổ chức!', 'error');
    return;
  }
  var pickedKeys = Array.from(document.querySelectorAll('input[name="chkShirtMailRow"]:checked'))
    .filter(function (cb) { return !cb.disabled; })
    .map(function (cb) { return cb.value; });
  if (!pickedKeys.length) {
    showToast('Vui lòng tích chọn ít nhất 01 Trại sinh có địa chỉ Email hợp lệ!', 'error');
    return;
  }
  if (APP.mailQuota >= 0 && pickedKeys.length > APP.mailQuota) {
    showToast('Lưu ý: Số lượng chọn (' + pickedKeys.length + ') vượt quá hạn mức Gmail còn lại hôm nay (' + APP.mailQuota + ' email)!', 'error');
    return;
  }
  var mode = APP.shirtMailMode === 'invite' ? 'invite' : 'remind';
  var campVal = (document.getElementById('selMailShirtCamp') || {}).value || 'ALL';
  var modeTitle = mode === 'remind' ? 'NHẮC ĐĂNG KÝ SIZE ÁO - THẺ TRẠI' : 'THÔNG BÁO ĐĂNG KÝ SIZE ÁO - THẺ TRẠI';
  askActionConfirm(
    'Xác nhận phát hành Email Size áo - Thẻ trại',
    'Hệ thống sẽ gửi <b>' + pickedKeys.length + ' email [' + modeTitle + ']</b> tới danh sách Trại sinh đã chọn thuộc phạm vi <b>' + esc(campVal === 'ALL' ? 'Các trại phụ trách' : campVal) + '</b>' +
      (APP.mailQuota >= 0 ? (' (Hạn mức còn lại: <b>' + APP.mailQuota + ' email</b>)') : '') + '. Tiếp tục?',
    'Xác nhận gửi ' + pickedKeys.length + ' Email',
    function () {
      dispatchShirtSizeEmailsRequest_(pickedKeys, mode, campVal);
    }
  );
}

function dispatchShirtSizeEmailsRequest_(targetKeys, mode, campFilter) {
  var dl = String((document.getElementById('inpMailShirtDeadline') || {}).value || (DB.config && DB.config.HanDangKySizeAo) || '').trim();
  var webUrl = String((document.getElementById('inpMailShirtWebUrl') || {}).value || getDefaultWebAppLoginUrl()).trim();
  var note = String((document.getElementById('inpMailShirtNote') || {}).value || '').trim();

  var emailOverrides = {};
  (DB.regs || []).forEach(function (r) {
    if (isValidEmailClient(r.Email)) {
      var mk = normMssvClient(r.MSSV).toLowerCase();
      if (mk) emailOverrides[mk] = r.Email.trim().toLowerCase();
    }
  });

  if (isGasRuntime()) {
    var btn = document.getElementById('btnExecSendShirtMail');
    if (btn) btn.disabled = true;
    showToast('Đang phát hành Email Size áo - Thẻ trại qua máy chủ Gmail...', 'info');
    var payload = {
      mode: mode,
      campFilter: campFilter || 'ALL',
      targetKeys: targetKeys,
      emailOverrides: emailOverrides,
      deadline: dl,
      webAppUrl: webUrl,
      customNote: note,
      _userCtx: buildClientUserContext()
    };
    callGasWithRetry('sendShirtSizeEmailsGas', [JSON.stringify(payload)], function (res) {
      if (btn) btn.disabled = false;
      if (!res || (!res.success && !res.sentCount)) {
        showToast(res && res.message ? res.message : 'Không thể gửi Email Size áo - Thẻ trại!', 'error');
        refreshLiveMailQuota(true);
        return;
      }
      if (res.db) {
        applyLoadedGasDb({ db: res.db, mailQuota: res.mailQuota !== undefined ? res.mailQuota : res.quotaRemaining });
      } else {
        refreshLiveMailQuota(true);
      }
      renderCurrentAndGlobal();
      showToast(res.message || ('Đã gửi thành công ' + res.sentCount + ' Email Size áo - Thẻ trại!'));
    }, function (err) {
      if (btn) btn.disabled = false;
      showToast('Lỗi máy chủ khi gửi Email Size áo - Thẻ trại: ' + (err && err.message ? err.message : err), 'error');
    }, 0);
    return;
  }

  // Chế độ mô phỏng trực tiếp trên trình duyệt / Canvas
  var scopeInfo = getMailScopedCampsInfo();
  var allowedSet = {};
  scopeInfo.codes.forEach(function (c) { allowedSet[c] = true; });
  var keySet = {};
  (targetKeys || []).forEach(function (k) {
    keySet[String(k).toLowerCase()] = true;
    var nk = normMssvClient(k).toLowerCase();
    if (nk) keySet[nk] = true;
  });
  var campMap = {};
  (DB.camps || []).forEach(function (c) { campMap[c.MaTrai] = c; });
  var tNow = nowVNStr();
  var sentCnt = 0;
  var senderName = (APP.user && APP.user.fullName) || 'Ban Tổ chức';

  (DB.regs || []).forEach(function (r) {
    var mk = normMssvClient(r.MSSV).toLowerCase();
    var ek = String(r.Email || '').toLowerCase();
    if (!keySet[mk] && !keySet[ek] && !keySet[String(r.MSSV || '').toLowerCase()]) return;
    if (!scopeInfo.isGlobal && !allowedSet[r.MaTrai]) return;
    if (!isValidEmailClient(r.Email)) return;
    var sr = getShirtRegRecordForCamper(r, DB);
    var hasBoth = !!(((sr && sr.SizeAo) || r.SizeAo) && getCamperPortraitUrl(sr || recSafe(r), DB));
    if (mode === 'remind' && hasBoth) return;

    var cObj = campMap[r.MaTrai] || {};
    r.TrangThaiMailSizeAo = mode === 'remind' ? 'Đã nhắc ĐK' : 'Đã gửi ĐK';
    r.ThoiGianGuiMailSizeAo = tNow;
    sentCnt++;
    DB.mailLogs.unshift({
      id: 'SIM_SIZE_' + Date.now() + '_' + sentCnt,
      time: tNow,
      type: mode === 'remind' ? 'SIZE_REMIND' : 'SIZE_INVITE',
      maTrai: r.MaTrai,
      sender: senderName,
      to: r.Email,
      subject: (mode === 'remind' ? '[NHẮC ĐĂNG KÝ SIZE ÁO - THẺ TRẠI] ' : '[THÔNG BÁO ĐĂNG KÝ SIZE ÁO - THẺ TRẠI] ') + (cObj.TenTrai || r.MaTrai) + ' – ' + (DB.config.TenHoiTrai || 'Hội trại Xuân 2027'),
      summary: (mode === 'remind' ? 'Nhắc ĐK Size áo - Thẻ trại: ' : 'Mời ĐK Size áo - Thẻ trại: ') + r.HoTen + ' (' + r.MSSV + ') • Hạn chót: ' + (dl || 'Theo TB'),
      zalo: webUrl || cObj.LinkZalo || ''
    });
  });

  if (APP.mailQuota >= sentCnt) updateAllMailQuotaBadges(APP.mailQuota - sentCnt);
  persistDb();
  renderCurrentAndGlobal();
  showToast('Đã phát hành ' + sentCnt + ' Email ' + (mode === 'remind' ? 'nhắc đăng ký Size áo - Thẻ trại' : 'đăng ký Size áo - Thẻ trại') + ' (đã lưu vào Hộp thư phát hành)!');
}
function recSafe(x) { return x; }

// -------------------------------------------------------------------------
// 2. GỬI MAIL THÔNG BÁO HỌP TOÀN TRẠI (CHỈ ADMIN & THƯỜNG TRỰC BTC)
// -------------------------------------------------------------------------
function applyWholeMeetingPreset(presetKey) {
  var titleEl = document.getElementById('inpWholeMeetTitle');
  var attEl = document.getElementById('inpWholeMeetAttendees');
  var agendaEl = document.getElementById('inpWholeMeetAgenda');
  var chkC = document.getElementById('chkWholeGrpCampers');
  var chkB = document.getElementById('chkWholeGrpBtc');
  var chkL = document.getElementById('chkWholeGrpLeaders');

  if (presetKey === 'leaders') {
    if (chkC) chkC.checked = false;
    if (chkB) chkB.checked = true;
    if (chkL) chkL.checked = true;
    if (titleEl) titleEl.value = 'Họp Liên tịch Ban Tổ chức & Ban Điều hành 15 Tiểu trại Hội trại Xuân 2027';
    if (attEl) attEl.value = 'Thường trực BTC, Thành viên BTC phụ trách trại, Trại trưởng & Trại phó 15 Tiểu trại';
    if (agendaEl) agendaEl.value = '1. Rà soát tiến độ quân số, đăng ký Size áo đồng phục và bốc thăm vị trí dựng trại 15 Tiểu trại.\n2. Thống nhất phương án điều phối Trò chơi lớn, Phiên chợ quê và Đêm lửa trại.\n3. Phân công trực an ninh, PCCC và chấm điểm thi đua Toàn đoàn.';
  } else if (presetKey === 'rehearsal') {
    if (chkC) chkC.checked = true;
    if (chkB) chkB.checked = true;
    if (chkL) chkL.checked = true;
    if (titleEl) titleEl.value = 'Thông báo Tập trung Tổng duyệt & Phổ biến phương án Nhập trại Xuân Đinh Mùi 2027';
    if (attEl) attEl.value = 'Toàn thể Ban Tổ chức, Ban Điều hành & Trại sinh 15 Tiểu trại';
    if (agendaEl) agendaEl.value = '1. Tổng duyệt đội hình Khai mạc, Đồng diễn Dân vũ & Semaphore toàn Hội trại.\n2. Bàn giao sơ đồ khu vực dựng cổng trại và kiểm tra an toàn điện – PCCC.\n3. Điểm danh quân số chính thức trước giờ Nhập trại.';
  } else {
    if (chkC) chkC.checked = true;
    if (chkB) chkB.checked = true;
    if (chkL) chkL.checked = true;
    if (titleEl) titleEl.value = 'Họp toàn trại triển khai Kế hoạch & Nội quy Hội trại Xuân Đinh Mùi 2027';
    if (attEl) attEl.value = 'Thường trực BTC, Thành viên BTC, BĐH 15 Tiểu trại & Toàn thể Trại sinh';
    if (agendaEl) agendaEl.value = '1. Phổ biến Kế hoạch tổng thể, lịch trình 2 ngày 30–31/12/2026 và thể lệ 16 môn thi.\n2. Quán triệt quy chế an ninh, an toàn PCCC và kỷ luật nội trú KTX.\n3. Giải đáp thắc mắc của 15 Tiểu trại và chốt mốc bàn giao mặt bằng dựng trại.';
  }
  renderWholeMeetingModule();
}

function collectMeetingCandidates_(scopeMode, campFilter, includeCampers, includeBtc, includeLeaders) {
  var scopeInfo = getMailScopedCampsInfo();
  var allowedSet = {};
  scopeInfo.codes.forEach(function (c) { allowedSet[c] = true; });
  var list = [];
  var seenKey = {};

  var pushPerson = function pushPerson(idKey, fullName, roleLabel, maTrai, email, mssv, refObj) {
    if (scopeMode === 'sub' && !scopeInfo.isGlobal && (!maTrai || !allowedSet[maTrai])) return;
    if (campFilter && campFilter !== 'ALL' && maTrai !== 'ALL' && maTrai !== campFilter) {
      var parts = String(maTrai || '').split(/[,;|\s]+/);
      if (parts.indexOf(campFilter) === -1) return;
    }
    var finalEm = String(INLINE_MEETING_EMAIL_MAP[idKey] !== undefined ? INLINE_MEETING_EMAIL_MAP[idKey] : (email || '')).trim().toLowerCase();
    var dedup = finalEm ? ('em_' + finalEm) : ('id_' + idKey);
    if (seenKey[dedup]) return;
    seenKey[dedup] = true;
    list.push({
      idKey: idKey,
      fullName: fullName || idKey,
      roleLabel: roleLabel,
      maTrai: maTrai || 'ALL',
      email: finalEm,
      mssv: mssv || '',
      refObj: refObj || null
    });
  };

  if (includeBtc || includeLeaders) {
    (DB.users || []).forEach(function (u) {
      if (u.Active === false) return;
      var r = String(u.Role || '').trim();
      var isBtc = (r === 'admin' || r === 'thuong_truc_btc' || r === 'thanh_vien_btc' || r === 'ctv');
      var isLead = (r === 'trai_truong' || r === 'trai_pho');
      if (isBtc && !includeBtc) return;
      if (isLead && !includeLeaders) return;
      if (!isBtc && !isLead) return;
      if (scopeMode === 'sub') {
        var uMa = String(u.MaTrai || '').trim().toUpperCase();
        if (uMa === 'ALL') return;
      }
      var resolvedEm = u.Email || (typeof resolveStaffUserEmail === 'function' ? resolveStaffUserEmail(u) : '');
      var primaryCamp = String(u.MaTrai || 'ALL').split(/[,;|\s]+/).map(function (x) { return normalizeCampCodeClient(x); }).filter(Boolean)[0] || 'ALL';
      pushPerson('U_' + u.Username, u.FullName || u.Username, getRoleTitle(r), scopeMode === 'sub' && campFilter !== 'ALL' ? campFilter : (primaryCamp || u.MaTrai || 'ALL'), resolvedEm, '', u);
    });
  }

  if (includeCampers) {
    (DB.regs || []).forEach(function (reg) {
      pushPerson('R_' + (reg.MSSV || reg.Email), reg.HoTen || reg.MSSV, 'Trại sinh', reg.MaTrai, reg.Email || '', reg.MSSV || '', reg);
    });
  }

  return list;
}

function renderWholeMeetingModule() {
  if (!canSendWholeCampMeetingMail()) return;
  var selCamp = document.getElementById('selWholeMeetCamp');
  if (selCamp) {
    var prev = selCamp.value || 'ALL';
    selCamp.innerHTML = '<option value="ALL">Tất cả 15 Tiểu trại &amp; BTC Toàn đoàn</option>' +
      (DB.camps || []).map(function (c) {
        return '<option value="' + esc(c.MaTrai) + '"' + (c.MaTrai === prev ? ' selected' : '') + '>' + esc(c.TenTrai) + '</option>';
      }).join('');
    selCamp.value = prev;
  }
  renderWholeMeetingRecipientsTable();
  renderWholeMeetingPreview();
  refreshIcons();
}

function getWholeMeetingFilteredList_() {
  var incC = !!(document.getElementById('chkWholeGrpCampers') || {}).checked;
  var incB = !!(document.getElementById('chkWholeGrpBtc') || {}).checked;
  var incL = !!(document.getElementById('chkWholeGrpLeaders') || {}).checked;
  var campVal = (document.getElementById('selWholeMeetCamp') || {}).value || 'ALL';
  var q = String((document.getElementById('inpWholeMeetSearch') || {}).value || '').trim().toLowerCase();
  return collectMeetingCandidates_('whole', campVal, incC, incB, incL).filter(function (item) {
    if (!q) return true;
    var hay = (item.fullName + ' ' + item.roleLabel + ' ' + item.maTrai + ' ' + item.email + ' ' + item.mssv).toLowerCase();
    return hay.indexOf(q) !== -1;
  });
}

function renderWholeMeetingRecipientsTable() {
  var tb = document.getElementById('tbodyWholeMeetRecipients');
  if (!tb) return;
  var list = getWholeMeetingFilteredList_();
  if (!list.length) {
    var seedBtn = (!isGasRuntime() && (!DB.regs || DB.regs.length === 0))
      ? '<div class="mt-2"><button type="button" onclick="seedPreviewCampersForTesting()" class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-red-950 font-extrabold text-xs">⚡ Nạp thêm 6 Trại sinh mẫu để kiểm thử</button></div>'
      : '';
    tb.innerHTML = '<tr><td colspan="5" class="py-7 text-center text-stone-400">Không có người nhận nào khớp bộ lọc thành phần trên.' + seedBtn + '</td></tr>';
    updateWholeMeetSelectedCount();
    return;
  }
  tb.innerHTML = list.map(function (p) {
    var hasEm = isValidEmailClient(p.email);
    return '<tr class="hover:bg-stone-50">' +
      '<td data-label="Chọn gửi" class="py-2 px-2.5 text-center">' +
        '<input type="checkbox" name="chkWholeMeetRow" value="' + esc(p.idKey) + '" ' + (hasEm ? 'checked' : 'disabled') + ' onchange="updateWholeMeetSelectedCount()" class="w-4 h-4 accent-red-700">' +
      '</td>' +
      '<td data-label="Họ và tên" class="py-2 px-2.5 font-bold text-slate-800">' + esc(p.fullName) + (p.mssv ? (' <span class="text-[11px] font-normal text-stone-500">(' + esc(p.mssv) + ')</span>') : '') + '</td>' +
      '<td data-label="Vai trò" class="py-2 px-2.5"><span class="px-2 py-0.5 rounded-full bg-stone-100 text-slate-700 font-bold text-[10px]">' + esc(p.roleLabel) + '</span></td>' +
      '<td data-label="Tiểu trại" class="py-2 px-2.5 font-bold text-red-800">' + esc(p.maTrai === 'ALL' ? 'Toàn trại' : p.maTrai) + '</td>' +
      '<td data-label="Email nhận thông báo" class="py-2 px-2.5 mob-full-row">' +
        '<input type="email" value="' + esc(p.email) + '" onchange="updateInlineMeetingRecipientEmail(\'' + esc(p.idKey) + '\', this.value, \'whole\')" placeholder="Bổ sung email..." class="w-full sm:min-w-[180px] border ' + (hasEm ? 'border-stone-300 bg-white' : 'border-amber-400 bg-amber-50') + ' rounded-lg px-2.5 py-1.5 sm:py-1 text-[11px] font-semibold">' +
      '</td>' +
    '</tr>';
  }).join('');
  updateWholeMeetSelectedCount();
}

function toggleSelectAllWholeMeet(checked) {
  document.querySelectorAll('input[name="chkWholeMeetRow"]').forEach(function (cb) {
    if (!cb.disabled) cb.checked = !!checked;
  });
  updateWholeMeetSelectedCount();
}

function updateWholeMeetSelectedCount() {
  var cbs = Array.from(document.querySelectorAll('input[name="chkWholeMeetRow"]'));
  var sel = cbs.filter(function (cb) { return cb.checked && !cb.disabled; }).length;
  var lbl = document.getElementById('lblWholeMeetSelectedCnt');
  if (lbl) lbl.innerText = 'Đã chọn gửi: ' + sel + ' / ' + cbs.length + ' người';
}

function updateInlineMeetingRecipientEmail(idKey, val, whichPane) {
  var em = String(val || '').trim().toLowerCase();
  INLINE_MEETING_EMAIL_MAP[idKey] = em;
  if (idKey.indexOf('U_') === 0) {
    var un = idKey.slice(2);
    var u = (DB.users || []).find(function (x) { return x.Username === un; });
    if (u && isAdminUser()) { u.Email = em; persistDb(); }
  } else if (idKey.indexOf('R_') === 0) {
    var rk = idKey.slice(2);
    var nk = normMssvClient(rk);
    var reg = (DB.regs || []).find(function (x) { return (nk && normMssvClient(x.MSSV) === nk) || x.Email === rk; });
    if (reg) { reg.Email = em; persistDb(); }
  }
  if (whichPane === 'whole') renderWholeMeetingRecipientsTable();
  else renderSubMeetingRecipientsTable();
}

function buildMeetingPreviewCardHtml_(isWhole, data) {
  var grad = isWhole ? 'linear-gradient(135deg,#7f1d1d,#b91c1c)' : 'linear-gradient(135deg,#0f766e,#0284c7)';
  var accent = isWhole ? '#b91c1c' : '#0f766e';
  var softBg = isWhole ? '#fef2f2' : '#f0fdfa';
  var softBd = isWhole ? '#fecaca' : '#99f6e4';
  var tenHoiTrai = (DB.config && DB.config.TenHoiTrai) || 'HỘI TRẠI XUÂN ĐINH MÙI - NĂM 2027';

  return '<div style="font-family:Segoe UI,Roboto,sans-serif;background:#fff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;color:#1e293b;font-size:12.5px;">' +
    '<div style="background:' + grad + ';padding:16px;text-align:center;color:#fff;">' +
      '<div style="font-size:10px;opacity:0.9;">KÝ TÚC XÁ TRƯỜNG ĐẠI HỌC SƯ PHẠM TP.HCM</div>' +
      '<div style="font-size:14.5px;font-weight:800;margin:4px 0;">' + esc(data.headerTitle) + '</div>' +
      '<div style="font-size:11.5px;color:#fde68a;font-weight:700;">' + esc(tenHoiTrai) + '</div>' +
    '</div>' +
    '<div style="padding:16px;">' +
      '<p style="margin:0 0 8px;">Trân trọng kính gửi <b>' + esc(data.greeting) + '</b>,</p>' +
      '<div style="background:' + softBg + ';border:1.5px solid ' + softBd + ';border-radius:10px;padding:12px;margin-bottom:10px;space-y:4px;">' +
        '<div style="margin-bottom:4px;">Nội dung họp: <b style="color:' + accent + ';font-size:13.5px;">' + esc(data.title || '(Chưa nhập tiêu đề)') + '</b></div>' +
        (data.campLine ? ('<div style="margin-bottom:4px;">Tiểu trại: <b style="color:' + accent + ';">' + esc(data.campLine) + '</b></div>') : '') +
        '<div style="margin-bottom:4px;">Thời gian: <b style="color:#dc2626;">' + esc(data.time || '(Chưa nhập thời gian)') + '</b></div>' +
        '<div style="margin-bottom:4px;">Hình thức: <b>' + esc(data.format) + '</b></div>' +
        '<div style="margin-bottom:4px;">Địa điểm / Phòng họp: <b>' + esc(data.location || '(Chưa nhập địa điểm)') + '</b></div>' +
        '<div style="margin-bottom:4px;">Thành phần: <span>' + esc(data.attendees) + '</span></div>' +
        '<div>Chủ trì / Liên hệ: <b>' + esc(data.host) + '</b></div>' +
      '</div>' +
      (data.agenda ? ('<div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;margin-bottom:10px;"><div style="font-weight:800;color:' + accent + ';margin-bottom:4px;">📋 NỘI DUNG TRỌNG TÂM &amp; CHUẨN BỊ:</div><div style="white-space:pre-line;line-height:1.5;">' + esc(data.agenda) + '</div></div>') : '') +
      (data.note ? ('<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:8px 10px;color:#92400e;margin-bottom:10px;"><b>💡 Lưu ý:</b> ' + esc(data.note) + '</div>') : '') +
      '<div style="text-align:center;margin-top:10px;">' +
        (data.link ? ('<span style="display:inline-block;background:' + accent + ';color:#fff;font-weight:800;padding:8px 16px;border-radius:8px;font-size:11.5px;margin:3px;">🎥 VÀO PHÒNG HỌP / TÀI LIỆU</span>') : '') +
        (data.zalo ? '<span style="display:inline-block;background:#0284c7;color:#fff;font-weight:700;padding:8px 14px;border-radius:8px;font-size:11.5px;margin:3px;">💬 NHÓM ZALO TIỂU TRẠI</span>' : '') +
      '</div>' +
    '</div>' +
  '</div>';
}

function renderWholeMeetingPreview() {
  var box = document.getElementById('mailWholeLivePreviewBox');
  if (!box) return;
  box.innerHTML = buildMeetingPreviewCardHtml_(true, {
    headerTitle: 'THÔNG BÁO TRIỆU TẬP HỌP TOÀN TRẠI',
    greeting: 'Ban Tổ chức, Ban Điều hành & Toàn thể Trại sinh',
    title: (document.getElementById('inpWholeMeetTitle') || {}).value || '',
    time: (document.getElementById('inpWholeMeetTime') || {}).value || '',
    format: (document.getElementById('selWholeMeetFormat') || {}).value || 'Trực tiếp',
    location: (document.getElementById('inpWholeMeetLocation') || {}).value || '',
    link: (document.getElementById('inpWholeMeetLink') || {}).value || '',
    attendees: (document.getElementById('inpWholeMeetAttendees') || {}).value || '',
    host: (document.getElementById('inpWholeMeetHost') || {}).value || '',
    agenda: (document.getElementById('inpWholeMeetAgenda') || {}).value || '',
    note: (document.getElementById('inpWholeMeetNote') || {}).value || '',
    zalo: ''
  });
}

function confirmAndSendWholeMeetingEmails() {
  if (!canSendWholeCampMeetingMail()) {
    showToast('Chỉ Admin và Thường trực Ban Tổ chức mới có quyền gửi thông báo Họp toàn trại!', 'error');
    return;
  }
  var title = String((document.getElementById('inpWholeMeetTitle') || {}).value || '').trim();
  var time = String((document.getElementById('inpWholeMeetTime') || {}).value || '').trim();
  var location = String((document.getElementById('inpWholeMeetLocation') || {}).value || '').trim();
  if (!title || !time || !location) {
    showToast('Vui lòng nhập đầy đủ Tiêu đề cuộc họp, Thời gian họp và Địa điểm!', 'error');
    return;
  }
  var selectedIds = {};
  Array.from(document.querySelectorAll('input[name="chkWholeMeetRow"]:checked')).forEach(function (cb) {
    if (!cb.disabled) selectedIds[cb.value] = true;
  });
  var allCandidates = getWholeMeetingFilteredList_();
  var recipients = allCandidates.filter(function (c) {
    return selectedIds[c.idKey] && isValidEmailClient(c.email);
  });
  if (!recipients.length) {
    showToast('Vui lòng chọn ít nhất 01 người nhận có địa chỉ Email hợp lệ!', 'error');
    return;
  }

  askActionConfirm(
    'Xác nhận gửi Email Họp toàn trại',
    'Phát hành thông báo <b>[' + esc(title) + ']</b> tới <b>' + recipients.length + ' địa chỉ Email</b> đã chọn?',
    'Phát hành ' + recipients.length + ' Email',
    function () {
      dispatchMeetingEmailsRequest_('whole', 'ALL', {
        meetingTitle: title,
        meetingTime: time,
        meetingFormat: (document.getElementById('selWholeMeetFormat') || {}).value || 'Trực tiếp',
        meetingLocation: location,
        meetingLink: String((document.getElementById('inpWholeMeetLink') || {}).value || '').trim(),
        attendeesDesc: String((document.getElementById('inpWholeMeetAttendees') || {}).value || '').trim(),
        hostInfo: String((document.getElementById('inpWholeMeetHost') || {}).value || '').trim(),
        agenda: String((document.getElementById('inpWholeMeetAgenda') || {}).value || '').trim(),
        extraNote: String((document.getElementById('inpWholeMeetNote') || {}).value || '').trim(),
        createAttendanceSession: !!(document.getElementById('chkWholeMeetCreateAtt') || {}).checked
      }, recipients);
    }
  );
}

// -------------------------------------------------------------------------
// 3. GỬI MAIL THÔNG BÁO HỌP TIỂU TRẠI (ADMIN, TT BTC & TT/TV BTC THEO TRẠI MÌNH)
// -------------------------------------------------------------------------
function applySubMeetingPreset(presetKey) {
  var titleEl = document.getElementById('inpSubMeetTitle');
  var agendaEl = document.getElementById('inpSubMeetAgenda');
  if (presetKey === 'm2') {
    if (titleEl) titleEl.value = 'Họp Tiểu trại lần 2 – Chốt phương án dựng Cổng trại, Phiên chợ quê & 16 phần thi';
    if (agendaEl) agendaEl.value = '1. Duyệt thiết kế cổng trại, phân công nhóm chuẩn bị vật liệu tre/trang trí và hậu cần ẩm thực.\n2. Chốt danh sách chính thức dự thi Kéo co, Trò chơi lớn, Mâm ngũ quả, Báo tường và Hóa trang.\n3. Phổ biến giờ tập trung nhận mặt bằng dựng trại chiều tối 30/12/2026.';
  } else if (presetKey === 'practice') {
    if (titleEl) titleEl.value = 'Thông báo tập trung luyện tập Dân vũ, Semaphore & Văn nghệ của Tiểu trại';
    if (agendaEl) agendaEl.value = '1. Tập luyện đội hình Đồng diễn Dân vũ, Điệu nhảy Việt Nam và Semaphore theo nhạc mẫu của BTC.\n2. Khớp tiết mục trình diễn Trang phục dân tộc & Hóa trang.\n3. Điểm danh chuyên cần cộng điểm quá trình của Tiểu trại.';
  } else {
    if (titleEl) titleEl.value = 'Họp Tiểu trại lần 1 – Làm quen, triển khai kế hoạch & phân công nhiệm vụ';
    if (agendaEl) agendaEl.value = '1. Ra mắt thành viên Tiểu trại, thống nhất quy chế sinh hoạt và tham gia đầy đủ Nhóm Zalo Tiểu trại.\n2. Phân công tổ dựng cổng trại, gian hàng ẩm thực, mâm ngũ quả, báo tường và đội hình Kéo co – Dân vũ – Semaphore.\n3. Rà soát đăng ký Size áo đồng phục Tiểu trại đúng hạn.';
  }
  renderSubMeetingPreview();
}

function renderSubMeetingModule() {
  if (!canSendSubCampMeetingMail()) return;
  var scopeInfo = getMailScopedCampsInfo();
  var permBanner = document.getElementById('lblMailSubPermBanner');
  if (permBanner) {
    if (scopeInfo.isGlobal) {
      permBanner.innerHTML = 'Quyền điều phối <b>' + esc(APP.user && APP.user.roleName || 'Admin / Thường trực BTC') + '</b>: Được phép chọn gửi thông báo Họp tiểu trại cho <b>bất kỳ Tiểu trại nào trong 15 Tiểu trại</b>.';
    } else {
      var names = scopeInfo.camps.map(function (c) { return c.TenTrai; }).join(', ') || 'Chưa gán Tiểu trại';
      permBanner.innerHTML = 'Phân quyền theo Tiểu trại phụ trách (<b>' + esc(APP.user && APP.user.roleName || '') + '</b>): Bạn chỉ hiển thị và gửi thông báo Họp tiểu trại cho <b>' + esc(names) + '</b>.';
    }
  }

  var selCamp = document.getElementById('selMailSubCamp');
  populateScopedCampSelect_(selCamp, scopeInfo, scopeInfo.camps.length > 1, selCamp ? selCamp.value : '');
  onChangeSubMeetingCamp();
  refreshIcons();
}

function onChangeSubMeetingCamp() {
  var scopeInfo = getMailScopedCampsInfo();
  var selCamp = document.getElementById('selMailSubCamp');
  var campVal = selCamp ? selCamp.value : '';
  var cObj = (campVal && campVal !== 'ALL' && campVal !== '__NONE__')
    ? (DB.camps || []).find(function (c) { return c.MaTrai === campVal; })
    : (scopeInfo.camps[0] || null);

  var strip = document.getElementById('mailSubCampInfoStrip');
  var badgePrev = document.getElementById('badgeMailSubPreviewCamp');
  var hostInp = document.getElementById('inpSubMeetHost');

  if (badgePrev) {
    badgePrev.innerText = campVal === 'ALL'
      ? (scopeInfo.isGlobal ? '15 Tiểu trại' : (scopeInfo.camps.length + ' trại phụ trách'))
      : (cObj ? cObj.MaTrai : 'Tiểu trại');
  }

  if (strip) {
    if (campVal === 'ALL') {
      strip.innerHTML = '<div><b>Phạm vi đang chọn:</b> Gửi đồng loạt theo từng Tiểu trại (' +
        (scopeInfo.isGlobal ? 'Tất cả 15 Tiểu trại' : scopeInfo.camps.map(function (x) { return x.MaTrai; }).join(', ')) +
        ') • Hệ thống tự động gắn đúng Tên trại, Màu áo &amp; Link Zalo của từng Tiểu trại vào từng Email!</div>';
    } else if (cObj) {
      strip.innerHTML =
        '<div class="space-y-0.5">' +
          '<div class="font-extrabold text-teal-950">' + esc(cObj.TenTrai) + ' <span class="font-semibold text-stone-600">• Màu áo: ' + esc(cObj.MauAo || '—') + '</span></div>' +
          '<div class="text-[11px] text-stone-600">Trại trưởng: <b>' + esc(cObj.TraiTruong || 'Chưa cập nhật') + '</b>' + (cObj.SDTTraiTruong ? (' • SĐT: <b>' + esc(cObj.SDTTraiTruong) + '</b>') : '') + '</div>' +
        '</div>' +
        (cObj.LinkZalo ? ('<a href="' + esc(cObj.LinkZalo) + '" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-sky-600 text-white font-bold text-[11px]">Link Zalo Trại ↗</a>') : '');
      if (hostInp && (!hostInp.value || hostInp.dataset.autoFilled === '1')) {
        hostInp.value = (cObj.TraiTruong ? ('Trại trưởng ' + cObj.TraiTruong) : 'Ban Điều hành ' + cObj.MaTrai) +
          (cObj.SDTTraiTruong ? (' (' + cObj.SDTTraiTruong + ')') : '');
        hostInp.dataset.autoFilled = '1';
      }
    } else {
      strip.innerHTML = '<span class="text-amber-800 font-semibold">Tài khoản chưa được gán Mã Tiểu trại phụ trách.</span>';
    }
  }

  renderSubMeetingRecipientsTable();
  renderSubMeetingPreview();
}

function getSubMeetingFilteredList_() {
  var selCamp = document.getElementById('selMailSubCamp');
  var campVal = selCamp ? selCamp.value : '__NONE__';
  if (campVal === '__NONE__') return [];
  var incC = !!(document.getElementById('chkSubGrpCampers') || {}).checked;
  var incS = !!(document.getElementById('chkSubGrpStaff') || {}).checked;
  var q = String((document.getElementById('inpSubMeetSearch') || {}).value || '').trim().toLowerCase();
  return collectMeetingCandidates_('sub', campVal, incC, incS, incS).filter(function (item) {
    if (!q) return true;
    var hay = (item.fullName + ' ' + item.roleLabel + ' ' + item.maTrai + ' ' + item.email + ' ' + item.mssv).toLowerCase();
    return hay.indexOf(q) !== -1;
  });
}

function renderSubMeetingRecipientsTable() {
  var tb = document.getElementById('tbodySubMeetRecipients');
  if (!tb) return;
  var list = getSubMeetingFilteredList_();
  if (!list.length) {
    var seedBtn = (!isGasRuntime() && (!DB.regs || DB.regs.length === 0))
      ? '<div class="mt-2"><button type="button" onclick="seedPreviewCampersForTesting()" class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-red-950 font-extrabold text-xs">⚡ Nạp nhanh 6 Trại sinh mẫu để kiểm thử</button></div>'
      : '';
    tb.innerHTML = '<tr><td colspan="5" class="py-7 text-center text-stone-400">Chưa có thành viên nào trong bộ lọc của Tiểu trại này.' + seedBtn + '</td></tr>';
    updateSubMeetSelectedCount();
    return;
  }
  tb.innerHTML = list.map(function (p) {
    var hasEm = isValidEmailClient(p.email);
    return '<tr class="hover:bg-stone-50">' +
      '<td data-label="Chọn gửi" class="py-2 px-2.5 text-center">' +
        '<input type="checkbox" name="chkSubMeetRow" value="' + esc(p.idKey) + '" ' + (hasEm ? 'checked' : 'disabled') + ' onchange="updateSubMeetSelectedCount()" class="w-4 h-4 accent-teal-700">' +
      '</td>' +
      '<td data-label="Thành viên" class="py-2 px-2.5 font-bold text-slate-800">' + esc(p.fullName) + (p.mssv ? (' <span class="text-[11px] font-normal text-stone-500">(' + esc(p.mssv) + ')</span>') : '') + '</td>' +
      '<td data-label="Vai trò" class="py-2 px-2.5"><span class="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 font-bold text-[10px]">' + esc(p.roleLabel) + '</span></td>' +
      '<td data-label="Tiểu trại" class="py-2 px-2.5 font-extrabold text-teal-900">' + esc(p.maTrai) + '</td>' +
      '<td data-label="Email nhận thông báo" class="py-2 px-2.5 mob-full-row">' +
        '<input type="email" value="' + esc(p.email) + '" onchange="updateInlineMeetingRecipientEmail(\'' + esc(p.idKey) + '\', this.value, \'sub\')" placeholder="Bổ sung email..." class="w-full sm:min-w-[180px] border ' + (hasEm ? 'border-stone-300 bg-white' : 'border-amber-400 bg-amber-50') + ' rounded-lg px-2.5 py-1.5 sm:py-1 text-[11px] font-semibold">' +
      '</td>' +
    '</tr>';
  }).join('');
  updateSubMeetSelectedCount();
}

function toggleSelectAllSubMeet(checked) {
  document.querySelectorAll('input[name="chkSubMeetRow"]').forEach(function (cb) {
    if (!cb.disabled) cb.checked = !!checked;
  });
  updateSubMeetSelectedCount();
}

function updateSubMeetSelectedCount() {
  var cbs = Array.from(document.querySelectorAll('input[name="chkSubMeetRow"]'));
  var sel = cbs.filter(function (cb) { return cb.checked && !cb.disabled; }).length;
  var lbl = document.getElementById('lblSubMeetSelectedCnt');
  if (lbl) lbl.innerText = 'Đã chọn gửi: ' + sel + ' / ' + cbs.length + ' thành viên';
}

function renderSubMeetingPreview() {
  var box = document.getElementById('mailSubLivePreviewBox');
  if (!box) return;
  var scopeInfo = getMailScopedCampsInfo();
  var campVal = (document.getElementById('selMailSubCamp') || {}).value || '';
  var cObj = (campVal && campVal !== 'ALL' && campVal !== '__NONE__')
    ? (DB.camps || []).find(function (c) { return c.MaTrai === campVal; })
    : (scopeInfo.camps[0] || { MaTrai: 'TT01', TenTrai: 'Tiểu trại 01 – Hoa Mai', MauAo: 'Đỏ tươi', LinkZalo: '' });

  box.innerHTML = buildMeetingPreviewCardHtml_(false, {
    headerTitle: 'THÔNG BÁO HỌP TIỂU TRẠI – ' + (cObj ? cObj.TenTrai.toUpperCase() : 'TIỂU TRẠI'),
    greeting: 'Thành viên ' + (cObj ? cObj.TenTrai : 'Tiểu trại'),
    campLine: cObj ? (cObj.TenTrai + (cObj.MauAo ? (' (Màu áo: ' + cObj.MauAo + ')') : '')) : '',
    title: (document.getElementById('inpSubMeetTitle') || {}).value || '',
    time: (document.getElementById('inpSubMeetTime') || {}).value || '',
    format: (document.getElementById('selSubMeetFormat') || {}).value || 'Họp trực tiếp',
    location: (document.getElementById('inpSubMeetLocation') || {}).value || '',
    link: (document.getElementById('inpSubMeetLink') || {}).value || '',
    attendees: (document.getElementById('inpSubMeetAttendees') || {}).value || '',
    host: (document.getElementById('inpSubMeetHost') || {}).value || (APP.user && APP.user.fullName) || 'Ban Điều hành Tiểu trại',
    agenda: (document.getElementById('inpSubMeetAgenda') || {}).value || '',
    note: (document.getElementById('inpSubMeetNote') || {}).value || '',
    zalo: cObj ? cObj.LinkZalo : ''
  });
}

function confirmAndSendSubMeetingEmails() {
  if (!canSendSubCampMeetingMail()) {
    showToast('Tài khoản của bạn không có quyền gửi Email thông báo Họp tiểu trại!', 'error');
    return;
  }
  var campVal = (document.getElementById('selMailSubCamp') || {}).value || '__NONE__';
  if (campVal === '__NONE__') {
    showToast('Tài khoản của bạn chưa được gán Tiểu trại phụ trách!', 'error');
    return;
  }
  var scopeInfo = getMailScopedCampsInfo();
  if (!scopeInfo.isGlobal && campVal !== 'ALL' && scopeInfo.codes.indexOf(campVal) === -1) {
    showToast('Bạn chỉ được phép gửi thông báo Họp tiểu trại cho đúng trại mình phụ trách!', 'error');
    return;
  }

  var title = String((document.getElementById('inpSubMeetTitle') || {}).value || '').trim();
  var time = String((document.getElementById('inpSubMeetTime') || {}).value || '').trim();
  var location = String((document.getElementById('inpSubMeetLocation') || {}).value || '').trim();
  if (!title || !time || !location) {
    showToast('Vui lòng nhập đầy đủ Tiêu đề buổi họp, Thời gian họp và Địa điểm tập trung!', 'error');
    return;
  }

  var selectedIds = {};
  Array.from(document.querySelectorAll('input[name="chkSubMeetRow"]:checked')).forEach(function (cb) {
    if (!cb.disabled) selectedIds[cb.value] = true;
  });
  var allCandidates = getSubMeetingFilteredList_();
  var recipients = allCandidates.filter(function (c) {
    return selectedIds[c.idKey] && isValidEmailClient(c.email);
  });
  if (!recipients.length) {
    showToast('Vui lòng chọn ít nhất 01 thành viên có địa chỉ Email hợp lệ!', 'error');
    return;
  }

  var campLabel = campVal === 'ALL'
    ? (scopeInfo.isGlobal ? '15 Tiểu trại' : ('Các trại phụ trách (' + scopeInfo.codes.join(', ') + ')'))
    : campVal;

  askActionConfirm(
    'Xác nhận gửi Email Họp tiểu trại',
    'Gửi thông báo <b>[' + esc(title) + ']</b> của <b>' + esc(campLabel) + '</b> tới <b>' + recipients.length + ' địa chỉ Email</b> đã chọn?',
    'Gửi ' + recipients.length + ' Email ngay',
    function () {
      dispatchMeetingEmailsRequest_('sub', campVal, {
        meetingTitle: title,
        meetingTime: time,
        meetingFormat: (document.getElementById('selSubMeetFormat') || {}).value || 'Họp trực tiếp',
        meetingLocation: location,
        meetingLink: String((document.getElementById('inpSubMeetLink') || {}).value || '').trim(),
        attendeesDesc: String((document.getElementById('inpSubMeetAttendees') || {}).value || '').trim(),
        hostInfo: String((document.getElementById('inpSubMeetHost') || {}).value || (APP.user && APP.user.fullName) || '').trim(),
        agenda: String((document.getElementById('inpSubMeetAgenda') || {}).value || '').trim(),
        extraNote: String((document.getElementById('inpSubMeetNote') || {}).value || '').trim(),
        createAttendanceSession: !!(document.getElementById('chkSubMeetCreateAtt') || {}).checked
      }, recipients);
    }
  );
}

function dispatchMeetingEmailsRequest_(meetingScope, campCode, formFields, recipients) {
  var cleanRecipients = recipients.map(function (r) {
    return {
      email: r.email,
      fullName: r.fullName,
      roleLabel: r.roleLabel,
      mssv: r.mssv || '',
      maTrai: r.maTrai || (campCode !== 'ALL' ? campCode : 'ALL')
    };
  });

  if (isGasRuntime()) {
    var btnId = meetingScope === 'whole' ? 'btnExecSendWholeMeet' : 'btnExecSendSubMeet';
    var btn = document.getElementById(btnId);
    if (btn) btn.disabled = true;
    showToast('Đang phát hành Email thông báo họp qua máy chủ Gmail...', 'info');
    var payload = Object.assign({}, formFields, {
      meetingScope: meetingScope,
      campCode: campCode,
      recipients: cleanRecipients,
      _userCtx: buildClientUserContext()
    });
    callGasWithRetry('sendMeetingNotificationEmailsGas', [JSON.stringify(payload)], function (res) {
      if (btn) btn.disabled = false;
      if (!res || (!res.success && !res.sentCount)) {
        showToast(res && res.message ? res.message : 'Không thể gửi Email thông báo họp!', 'error');
        return;
      }
      if (res.db) {
        applyLoadedGasDb({ db: res.db, mailQuota: res.quotaRemaining });
      }
      renderCurrentAndGlobal();
      showToast(res.message || ('Đã gửi thành công ' + res.sentCount + ' Email thông báo họp!'));
    }, function (err) {
      if (btn) btn.disabled = false;
      showToast('Lỗi máy chủ khi gửi Email thông báo họp: ' + (err && err.message ? err.message : err), 'error');
    }, 0);
    return;
  }

  // Mô phỏng trực tiếp trên trình duyệt / Canvas
  var tNow = nowVNStr();
  var senderName = (APP.user && APP.user.fullName) || 'Ban Tổ chức';
  var campMap = {};
  (DB.camps || []).forEach(function (c) { campMap[c.MaTrai] = c; });

  if (formFields.createAttendanceSession) {
    try {
      var sessList = DB.config.DanhSachDotDiemDanh ? JSON.parse(DB.config.DanhSachDotDiemDanh) : [];
      if (!Array.isArray(sessList)) sessList = [];
      var newId = (meetingScope === 'whole' ? 'HOP_TOAN_' : 'HOP_TT_') + String(Date.now()).slice(-5);
      var prefixTag = (meetingScope === 'sub' && campCode !== 'ALL') ? ('[' + campCode + '] ') : '';
      sessList.push({
        id: newId,
        cat: meetingScope === 'whole' ? 'hd_btc' : 'hop_trai',
        name: prefixTag + formFields.meetingTitle,
        time: formFields.meetingTime + ' • ' + formFields.meetingLocation
      });
      DB.config.DanhSachDotDiemDanh = JSON.stringify(sessList);
    } catch (e) {}
  }

  cleanRecipients.forEach(function (rec, idx) {
    var cObj = campMap[rec.maTrai] || null;
    var subj = (meetingScope === 'whole'
      ? '[THÔNG BÁO HỌP TOÀN TRẠI] '
      : ('[HỌP TIỂU TRẠI ' + (rec.maTrai !== 'ALL' ? rec.maTrai : '') + '] ')) +
      formFields.meetingTitle + ' – ' + (DB.config.TenHoiTrai || 'Hội trại Xuân 2027');
    DB.mailLogs.unshift({
      id: 'SIM_MEET_' + Date.now() + '_' + idx,
      time: tNow,
      type: meetingScope === 'whole' ? 'MEETING_WHOLE' : 'MEETING_SUB',
      maTrai: rec.maTrai || 'ALL',
      sender: senderName,
      to: rec.email,
      subject: subj,
      summary: 'Kính gửi ' + rec.fullName + ' • Thời gian: ' + formFields.meetingTime + ' • Địa điểm: ' + formFields.meetingLocation,
      zalo: formFields.meetingLink || (cObj ? cObj.LinkZalo : '')
    });
  });

  persistDb();
  renderCurrentAndGlobal();
  showToast('Đã phát hành ' + cleanRecipients.length + ' Email thông báo ' + (meetingScope === 'whole' ? 'Họp toàn trại' : 'Họp tiểu trại') + ' thành công!');
}

// ============================================================================
// PHÂN HỆ QUẢN LÝ & NỘP BÁO CÁO TIỂU TRẠI (V6.7)
// Phân quyền:
//  - Trại sinh (trai_sinh) & CTV: KHÔNG hiển thị menu, KHÔNG truy cập được.
//  - Admin & Thường trực BTC: Tạo yêu cầu nộp báo cáo mới (có ghi chú & tải file mẫu),
//    chỉnh sửa/khóa/xóa yêu cầu, theo dõi tiến độ 15 Tiểu trại, nhận xét/duyệt & xuất Excel.
//  - Trại trưởng, Trại phó & Thành viên BTC phụ trách trại: Chỉ nộp & cập nhật báo cáo
//    (gồm Ghi chú + Tải file lên Google Drive) cho đúng Tiểu trại mình phụ trách.
// ============================================================================
var REPORT_MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
var PENDING_REPORT_TEMPLATE_UPLOAD = null; // { name, mimeType, sizeBytes, sizeKB, dataUrl }
var PENDING_REPORT_SUBMIT_UPLOAD = null;   // { name, mimeType, sizeBytes, sizeKB, dataUrl }
var EXPANDED_REPORT_REQ_CARDS = {};

var REPORT_REQUEST_PRESETS = [
  {
    label: '1. Danh sách BĐH & Phân công trại',
    title: 'Báo cáo danh sách Ban Điều hành & phân công nhân sự Tiểu trại',
    note: 'Đề nghị Tiểu trại gửi danh sách chính thức Trại trưởng, các Trại phó, Thủ quỹ và phân công phụ trách từng mảng hoạt động (dựng trại, văn nghệ, trò chơi lớn, hậu cần, PCCC).'
  },
  {
    label: '2. Thiết kế Cổng trại & Báo tường',
    title: 'Báo cáo bản vẽ thiết kế Cổng trại, Báo tường A0 & phương án an toàn PCCC',
    note: 'Đính kèm file hình ảnh/PDF phác thảo cổng trại, bố cục báo tường A0 và danh mục vật dụng điện/nhiệt sử dụng tại khu vực Tiểu trại.'
  },
  {
    label: '3. Đăng ký Tiết mục & Dân vũ',
    title: 'Báo cáo đăng ký tiết mục Văn nghệ, Trang phục dân tộc & Hóa trang sắc xuân',
    note: 'Ghi rõ tên tiết mục, số lượng trại sinh tham gia, yêu cầu âm thanh/ánh sáng và đính kèm file nhạc nền hoặc kịch bản tóm tắt.'
  },
  {
    label: '4. Thực đơn Phiên chợ quê',
    title: 'Báo cáo thực đơn gian hàng Phiên chợ quê & cam kết an toàn thực phẩm',
    note: 'Liệt kê danh sách món ăn/thức uống dự kiến bán tại gian hàng, mức giá phiếu đề xuất và danh sách nhân sự trực gian hàng.'
  },
  {
    label: '5. Tổng kết Tiểu trại',
    title: 'Báo cáo tổng kết quân số tham gia & quyết toán thu chi Tiểu trại',
    note: 'Tổng hợp quân số thực tế qua các đợt điểm danh, đánh giá ưu/nhược điểm và đính kèm bảng tổng hợp thu chi nội bộ Tiểu trại.'
  }
];

function canManageReportRequests(uObj) {
  var u = uObj || APP.user;
  if (!u || isCamperRoleUser(u)) return false;
  return u.role === 'admin' || u.role === 'thuong_truc_btc';
}

function canAccessReportsModule(uObj) {
  var u = uObj || APP.user;
  if (!u || isCamperRoleUser(u)) return false;
  return ['admin', 'thuong_truc_btc', 'thanh_vien_btc', 'trai_truong', 'trai_pho'].indexOf(u.role) !== -1;
}

function getReportSubmittableCamps(uObj) {
  var u = uObj || APP.user;
  if (!canAccessReportsModule(u)) return [];
  if (canManageReportRequests(u)) {
    return (DB && Array.isArray(DB.camps) ? DB.camps : []).map(function (c) { return c.MaTrai; });
  }
  var allowed = getAllowedCampsForUser();
  if (Array.isArray(allowed)) return allowed.slice();
  return [];
}

function canUserSubmitReportForCamp(maTrai, uObj) {
  var u = uObj || APP.user;
  if (!maTrai || !canAccessReportsModule(u)) return false;
  if (canManageReportRequests(u)) return true;
  var myCamps = getReportSubmittableCamps(u);
  return myCamps.indexOf(maTrai) !== -1;
}

function parseReportTargetCamps(phamViStr) {
  var allCodes = (DB && Array.isArray(DB.camps) ? DB.camps : []).map(function (c) { return c.MaTrai; });
  var raw = String(phamViStr || 'ALL').trim();
  if (!raw || raw.toUpperCase() === 'ALL') return allCodes;
  var parts = raw.split(/[,;|\s]+/).map(function (s) { return s.trim().toUpperCase(); }).filter(Boolean);
  var valid = parts.filter(function (code) { return allCodes.indexOf(code) !== -1; });
  return valid.length ? valid : allCodes;
}

function isReportRequestApplicableToCamps(reqObj, campCodes) {
  if (!reqObj) return false;
  var targets = parseReportTargetCamps(reqObj.PhamViTrai);
  if (!Array.isArray(campCodes) || !campCodes.length) return false;
  for (var i = 0; i < campCodes.length; i++) {
    if (targets.indexOf(campCodes[i]) !== -1) return true;
  }
  return false;
}

function formatReportDeadlineDisplay(hanNopRaw) {
  var s = String(hanNopRaw || '').trim();
  if (!s) return 'Không giới hạn';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) {
    var parts = s.split('T');
    var dParts = parts[0].split('-');
    return parts[1].slice(0, 5) + ' • ' + dParts[2] + '/' + dParts[1] + '/' + dParts[0];
  }
  return s;
}

function isReportRequestPastDeadline(reqObj) {
  if (!reqObj || !reqObj.HanNop) return false;
  return isPastDeadline(reqObj.HanNop);
}

function formatFileSizeKbLabel(kbVal) {
  var kb = Number(kbVal) || 0;
  if (kb <= 0) return '';
  if (kb >= 1024) return (kb / 1024).toFixed(2) + ' MB';
  return Math.round(kb) + ' KB';
}

function findCampSubmissionForRequest(maYeuCau, maTrai) {
  var subs = (DB && Array.isArray(DB.reportSubmissions)) ? DB.reportSubmissions : [];
  return subs.find(function (s) {
    return String(s.MaYeuCau || '') === String(maYeuCau || '') && String(s.MaTrai || '') === String(maTrai || '');
  }) || null;
}

function updateReportsNavBadge() {
  var badge = document.getElementById('navBadgeReports');
  if (!badge) return;
  if (!canAccessReportsModule()) {
    badge.innerText = '0';
    return;
  }
  var reqs = (DB && Array.isArray(DB.reportRequests)) ? DB.reportRequests : [];
  var isManager = canManageReportRequests();
  if (isManager) {
    var openCnt = reqs.filter(function (r) { return String(r.TrangThai || 'Đang mở') !== 'Đã khóa'; }).length;
    badge.innerText = reqs.length ? (openCnt + ' đợt') : '0 đợt';
    badge.className = 'text-[10px] px-1.5 py-0.5 rounded-full font-extrabold shrink-0 ' +
      (openCnt > 0 ? 'bg-red-100 text-red-800' : 'bg-stone-200 text-stone-700');
  } else {
    var myCamps = getReportSubmittableCamps();
    var missingCnt = 0;
    reqs.forEach(function (req) {
      if (String(req.TrangThai || 'Đang mở') === 'Đã khóa') return;
      var targets = parseReportTargetCamps(req.PhamViTrai);
      myCamps.forEach(function (mc) {
        if (targets.indexOf(mc) === -1) return;
        var sub = findCampSubmissionForRequest(req.MaYeuCau, mc);
        if (!sub || sub.TrangThaiNop === 'Cần bổ sung') missingCnt++;
      });
    });
    badge.innerText = missingCnt > 0 ? (missingCnt + ' cần nộp') : 'Đủ';
    badge.className = 'text-[10px] px-1.5 py-0.5 rounded-full font-extrabold shrink-0 ' +
      (missingCnt > 0 ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800');
  }
}

function reloadReportsFromServer() {
  if (!isGasRuntime() || !APP.user) {
    renderReportsModule();
    showToast('Đã làm mới danh sách yêu cầu & bài nộp báo cáo.');
    return;
  }
  showToast('Đang đồng bộ dữ liệu báo cáo mới nhất từ máy chủ...', 'info');
  callGasWithRetry('loadWebAppDbForUserGas', [JSON.stringify(buildClientUserContext())], function (res) {
    if (res && res.success) {
      applyLoadedGasDb(res);
      renderCurrentAndGlobal();
      showToast('✓ Đã cập nhật dữ liệu nộp báo cáo mới nhất!');
    } else {
      showToast((res && res.message) || 'Không tải được dữ liệu báo cáo!', 'error');
    }
  }, function (err) {
    showToast('Lỗi kết nối máy chủ: ' + (err && err.message ? err.message : err), 'error');
  }, 1);
}
window.reloadReportsFromServer = reloadReportsFromServer;

function toggleExpandReportReqCard(maYeuCau) {
  EXPANDED_REPORT_REQ_CARDS[maYeuCau] = !EXPANDED_REPORT_REQ_CARDS[maYeuCau];
  renderReportsModule();
}
window.toggleExpandReportReqCard = toggleExpandReportReqCard;

function renderReportsModule() {
  if (!canAccessReportsModule()) return;
  updateReportsNavBadge();

  var u = APP.user || {};
  var isManager = canManageReportRequests(u);
  var myCamps = getReportSubmittableCamps(u);
  var campMap = {};
  (DB.camps || []).forEach(function (c) { campMap[c.MaTrai] = c; });

  var btnCreate = document.getElementById('btnCreateReportReq');
  if (btnCreate) btnCreate.classList.toggle('hidden', !isManager);

  var roleBanner = document.getElementById('reportsRoleBanner');
  var roleSub = document.getElementById('reportsRoleSubtitle');
  if (isManager) {
    if (roleSub) {
      roleSub.innerText = 'Tạo đợt yêu cầu nộp báo cáo mới (kèm ghi chú hướng dẫn & tệp biểu mẫu), theo dõi tiến độ nộp của 15 Tiểu trại theo thời gian thực và duyệt hồ sơ.';
    }
    if (roleBanner) {
      roleBanner.innerHTML =
        '<span>👑 <b>Quyền điều phối (' + esc(u.roleName || 'Admin / Thường trực BTC') + '):</b> Bạn có toàn quyền <b>Tạo yêu cầu nộp báo cáo mới</b>, đính kèm biểu mẫu, xem/tải file báo cáo của tất cả <b>15 Tiểu trại</b> và ghi nhận xét phản hồi.</span>' +
        '<span class="text-[11px] font-bold text-red-800">Thư mục lưu trữ tự động: Google Drive / BaoCao_HoiTraiXuan2027</span>';
    }
  } else {
    var myCampNames = myCamps.length
      ? myCamps.map(function (mc) { return campMap[mc] ? (mc + ' – ' + campMap[mc].TenTrai) : mc; }).join('; ')
      : 'Chưa được phân công Tiểu trại';
    if (roleSub) {
      roleSub.innerText = 'Xem yêu cầu từ Ban Tổ chức, nhập ghi chú báo cáo và tải tệp đính kèm trực tiếp cho Tiểu trại bạn phụ trách.';
    }
    if (roleBanner) {
      roleBanner.innerHTML =
        '<span>⛺ <b>Quyền nộp báo cáo Tiểu trại (' + esc(u.roleName || u.role) + '):</b> Tài khoản <b>' + esc(u.fullName || u.username) + '</b> được nộp và cập nhật báo cáo cho: <b class="text-red-800">' + esc(myCampNames) + '</b>.</span>';
    }
  }

  // Dropdown lọc Tiểu trại
  var selCamp = document.getElementById('fltReportCamp');
  var prevCamp = selCamp ? selCamp.value : '';
  if (selCamp) {
    if (isManager) {
      selCamp.innerHTML = '<option value="">Tất cả 15 Tiểu trại</option>' + (DB.camps || []).map(function (c) {
        return '<option value="' + esc(c.MaTrai) + '" ' + (c.MaTrai === prevCamp ? 'selected' : '') + '>' + esc(c.MaTrai + ' - ' + c.TenTrai) + '</option>';
      }).join('');
    } else if (myCamps.length <= 1) {
      var onlyMc = myCamps[0] || '';
      selCamp.innerHTML = onlyMc
        ? ('<option value="' + esc(onlyMc) + '">' + esc((campMap[onlyMc] && campMap[onlyMc].TenTrai) || onlyMc) + ' (Trại của bạn)</option>')
        : '<option value="__NONE__">Chưa gán Tiểu trại</option>';
      selCamp.value = onlyMc || '__NONE__';
    } else {
      selCamp.innerHTML = '<option value="">Các trại phụ trách (' + myCamps.length + ')</option>' + myCamps.map(function (mc) {
        var cObj = campMap[mc] || { MaTrai: mc, TenTrai: mc };
        return '<option value="' + esc(mc) + '" ' + (mc === prevCamp ? 'selected' : '') + '>' + esc(mc + ' - ' + cObj.TenTrai) + '</option>';
      }).join('');
    }
  }

  var allReqs = Array.isArray(DB.reportRequests) ? DB.reportRequests.slice() : [];
  var scopedReqs = isManager
    ? allReqs
    : allReqs.filter(function (req) { return isReportRequestApplicableToCamps(req, myCamps); });

  // Tính toán KPI
  var openReqsCount = 0;
  var totalSlots = 0;
  var submittedSlots = 0;
  scopedReqs.forEach(function (req) {
    var isLocked = String(req.TrangThai || 'Đang mở') === 'Đã khóa';
    if (!isLocked) openReqsCount++;
    var targets = parseReportTargetCamps(req.PhamViTrai);
    var relevantCamps = isManager
      ? targets
      : targets.filter(function (mc) { return myCamps.indexOf(mc) !== -1; });
    relevantCamps.forEach(function (mc) {
      totalSlots++;
      if (findCampSubmissionForRequest(req.MaYeuCau, mc)) submittedSlots++;
    });
  });

  var missingSlots = Math.max(0, totalSlots - submittedSlots);
  var elTotal = document.getElementById('kpiRepTotalReqs');
  var elOpenSub = document.getElementById('kpiRepOpenReqsSub');
  var elSubm = document.getElementById('kpiRepSubmitted');
  var elSubmTitle = document.getElementById('lblKpiRepSubmittedTitle');
  var elSubmSub = document.getElementById('kpiRepSubmittedSub');
  var elPend = document.getElementById('kpiRepPending');
  var elPendTitle = document.getElementById('lblKpiRepPendingTitle');
  var elScope = document.getElementById('kpiRepScopeLabel');
  var elScopeSub = document.getElementById('kpiRepScopeSub');

  if (elTotal) elTotal.innerText = scopedReqs.length;
  if (elOpenSub) elOpenSub.innerText = openReqsCount + ' đợt đang mở nhận bài';
  if (elSubmTitle) elSubmTitle.innerText = isManager ? 'Tổng lượt trại đã nộp' : 'Báo cáo trại đã nộp';
  if (elSubm) elSubm.innerText = submittedSlots + '/' + totalSlots;
  if (elSubmSub) {
    var pct = totalSlots > 0 ? Math.round((submittedSlots * 100) / totalSlots) : 0;
    elSubmSub.innerText = 'Đạt ' + pct + '% tiến độ yêu cầu';
  }
  if (elPendTitle) elPendTitle.innerText = isManager ? 'Lượt trại chưa nộp' : 'Báo cáo cần nộp';
  if (elPend) elPend.innerText = missingSlots;
  if (elScope) {
    elScope.innerText = isManager ? 'Toàn bộ 15 Tiểu trại' : (myCamps.length ? myCamps.join(', ') : 'Chưa gán trại');
  }
  if (elScopeSub) {
    elScopeSub.innerText = isManager ? 'Tạo yêu cầu & duyệt bài nộp' : 'Chỉ nộp cho Tiểu trại phụ trách';
  }

  // Áp dụng bộ lọc tìm kiếm
  var q = String((document.getElementById('fltReportQuery') || {}).value || '').trim().toLowerCase();
  var campFlt = selCamp ? selCamp.value : '';
  if (campFlt === '__NONE__') campFlt = '';
  var stFlt = (document.getElementById('fltReportStatus') || {}).value || 'all';

  var filteredReqs = scopedReqs.filter(function (req) {
    var isLocked = String(req.TrangThai || 'Đang mở') === 'Đã khóa';
    var targets = parseReportTargetCamps(req.PhamViTrai);
    var checkCamps = isManager
      ? (campFlt ? targets.filter(function (c) { return c === campFlt; }) : targets)
      : targets.filter(function (c) { return myCamps.indexOf(c) !== -1 && (!campFlt || c === campFlt); });

    if (campFlt && !checkCamps.length) return false;

    var doneForCheck = 0;
    checkCamps.forEach(function (mc) {
      if (findCampSubmissionForRequest(req.MaYeuCau, mc)) doneForCheck++;
    });
    var allDone = checkCamps.length > 0 && doneForCheck === checkCamps.length;

    if (stFlt === 'open' && isLocked) return false;
    if (stFlt === 'closed' && !isLocked) return false;
    if (stFlt === 'missing' && allDone) return false;
    if (stFlt === 'done' && !allDone) return false;

    if (q) {
      var hay = (req.MaYeuCau + ' ' + req.TieuDe + ' ' + (req.GhiChuYeuCau || '') + ' ' + (req.TenFileMau || '') + ' ' + (req.NguoiTao || '')).toLowerCase();
      var subMatch = checkCamps.some(function (mc) {
        var sb = findCampSubmissionForRequest(req.MaYeuCau, mc);
        if (!sb) return false;
        var shay = (sb.MaTrai + ' ' + (sb.TenTrai || '') + ' ' + (sb.GhiChu || '') + ' ' + (sb.TenFile || '') + ' ' + (sb.NguoiNop || '') + ' ' + (sb.NhanXetBTC || '')).toLowerCase();
        return shay.indexOf(q) !== -1;
      });
      if (hay.indexOf(q) === -1 && !subMatch) return false;
    }
    return true;
  });

  var container = document.getElementById('reportsRequestsContainer');
  if (!container) return;

  if (!isManager && myCamps.length === 0) {
    container.innerHTML =
      '<div class="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-center space-y-2">' +
        '<div class="text-sm font-extrabold text-amber-950">Tài khoản của bạn chưa được gán Mã Tiểu trại phụ trách</div>' +
        '<p class="text-xs text-amber-900">Vui lòng liên hệ Admin hoặc Thường trực Ban Tổ chức cập nhật Tiểu trại phụ trách trong mục Quản lý tài khoản hoặc Bảng phân công 15 Tiểu trại.</p>' +
      '</div>';
    refreshIcons();
    return;
  }

  if (!filteredReqs.length) {
    container.innerHTML =
      '<div class="rounded-2xl border-2 border-dashed border-stone-300 bg-white p-8 text-center space-y-2.5">' +
        '<div class="w-12 h-12 rounded-2xl bg-amber-100 text-red-800 mx-auto flex items-center justify-center"><i data-lucide="inbox" class="w-6 h-6"></i></div>' +
        '<div class="text-sm font-extrabold text-slate-800">' +
          (scopedReqs.length === 0 ? 'Hiện chưa có đợt yêu cầu nộp báo cáo nào từ Ban Tổ chức' : 'Không có yêu cầu báo cáo nào khớp bộ lọc tìm kiếm') +
        '</div>' +
        '<p class="text-xs text-stone-500 max-w-md mx-auto">' +
          (isManager
            ? 'Hãy bấm nút "Tạo yêu cầu nộp báo cáo mới" ở góc trên bên phải để phát hành đợt thu báo cáo cho 15 Tiểu trại.'
            : 'Khi Admin hoặc Thường trực BTC tạo yêu cầu nộp báo cáo mới cho Tiểu trại của bạn, nội dung và nút tải file nộp sẽ hiển thị ngay tại đây.') +
        '</p>' +
        (isManager && scopedReqs.length === 0
          ? '<div class="pt-1"><button type="button" onclick="openReportRequestModal(\'\')" class="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold shadow">+ Tạo yêu cầu nộp báo cáo đầu tiên</button></div>'
          : '') +
      '</div>';
    refreshIcons();
    return;
  }

  container.innerHTML = filteredReqs.map(function (req, idx) {
    var isLocked = String(req.TrangThai || 'Đang mở') === 'Đã khóa';
    var pastDl = isReportRequestPastDeadline(req);
    var allowLate = String(req.ChoPhepNopTre || 'TRUE').toUpperCase() !== 'FALSE';
    var canStillSubmit = !isLocked && (!pastDl || allowLate);

    var targets = parseReportTargetCamps(req.PhamViTrai);
    var displayCamps = isManager
      ? (campFlt ? targets.filter(function (c) { return c === campFlt; }) : targets)
      : targets.filter(function (c) { return myCamps.indexOf(c) !== -1 && (!campFlt || c === campFlt); });

    var submittedInTarget = 0;
    var missingCampCodes = [];
    targets.forEach(function (mc) {
      if (findCampSubmissionForRequest(req.MaYeuCau, mc)) submittedInTarget++;
      else missingCampCodes.push(mc);
    });

    var statusPill = isLocked
      ? '<span class="px-2.5 py-0.5 rounded-full bg-stone-200 text-stone-700 text-[11px] font-extrabold">🔒 Đã khóa nhận bài</span>'
      : (pastDl
        ? (allowLate
          ? '<span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-extrabold">⏰ Quá hạn (Cho nộp trễ)</span>'
          : '<span class="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-extrabold">⛔ Đã hết hạn nộp</span>')
        : '<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">🟢 Đang mở nhận bài</span>');

    var templateAttachmentHtml = req.LinkFileMau
      ? ('<div class="mt-2.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs">' +
          '<i data-lucide="paperclip" class="w-3.5 h-3.5 text-blue-700 shrink-0"></i>' +
          '<span class="font-semibold">Tài liệu / Biểu mẫu đính kèm từ BTC:</span>' +
          '<a href="' + esc(req.LinkFileMau) + '" target="_blank" rel="noopener noreferrer" class="font-extrabold text-blue-700 hover:underline">' + esc(req.TenFileMau || 'Tải biểu mẫu ↗') + '</a>' +
        '</div>')
      : '';

    var managerActionBtns = isManager
      ? ('<div class="flex items-center gap-1.5 flex-wrap">' +
          '<button type="button" onclick="openReportRequestModal(\'' + esc(req.MaYeuCau) + '\')" class="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 text-[11px] font-extrabold">✏️ Sửa yêu cầu</button>' +
          '<button type="button" onclick="toggleLockReportRequest(\'' + esc(req.MaYeuCau) + '\')" class="px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-300 text-slate-700 text-[11px] font-bold">' + (isLocked ? '🔓 Mở lại' : '🔒 Khóa nộp') + '</button>' +
          '<button type="button" onclick="deleteReportRequest(\'' + esc(req.MaYeuCau) + '\')" class="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-bold">🗑️ Xóa</button>' +
        '</div>')
      : '';

    var bodyHtml = '';
    if (isManager) {
      var isExpanded = EXPANDED_REPORT_REQ_CARDS[req.MaYeuCau] !== undefined
        ? !!EXPANDED_REPORT_REQ_CARDS[req.MaYeuCau]
        : (idx === 0 || filteredReqs.length <= 3);
      var pctDone = targets.length > 0 ? Math.round((submittedInTarget * 100) / targets.length) : 0;

      var rowsHtml = displayCamps.map(function (mc, rIdx) {
        var cObj = campMap[mc] || { MaTrai: mc, TenTrai: mc, MaMauAo: '#b91c1c' };
        var sub = findCampSubmissionForRequest(req.MaYeuCau, mc);
        var stBadge = '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-red-800 text-[10.5px] font-extrabold">Chưa nộp</span>';
        if (sub) {
          if (sub.TrangThaiNop === 'Đã duyệt') {
            stBadge = '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10.5px] font-extrabold">✓ Đã duyệt</span>';
          } else if (sub.TrangThaiNop === 'Cần bổ sung') {
            stBadge = '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10.5px] font-extrabold">⚠ Cần bổ sung</span>';
          } else if (sub.TrangThaiNop === 'Nộp trễ') {
            stBadge = '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10.5px] font-extrabold">⏰ Nộp trễ</span>';
          } else {
            stBadge = '<span class="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10.5px] font-extrabold">✓ Đã nộp</span>';
          }
        }
        var fileCell = (sub && sub.LinkFile)
          ? ('<a href="' + esc(sub.LinkFile) + '" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 font-extrabold text-[11px] break-all">' +
              '<span>📎 ' + esc(sub.TenFile || 'Mở file báo cáo') + '</span>' +
              (sub.DungLuongKB ? ('<span class="text-[10px] text-blue-600 font-semibold">(' + esc(formatFileSizeKbLabel(sub.DungLuongKB)) + ')</span>') : '') +
            '</a>')
          : '<span class="text-stone-400 text-[11px]">Chưa có file</span>';

        var noteCell = (sub && sub.GhiChu)
          ? ('<div class="text-slate-700 whitespace-pre-line leading-relaxed max-w-xs">' + esc(sub.GhiChu) + '</div>')
          : '<span class="text-stone-400">—</span>';

        var submitterCell = sub
          ? ('<div class="font-bold text-slate-800">' + esc(sub.NguoiNop || '—') + '</div>' +
             '<div class="text-[10.5px] text-stone-500">' + esc(sub.VaiTroNguoiNop || '') + (sub.ThoiGianNop ? (' • ' + esc(sub.ThoiGianNop)) : '') + '</div>')
          : '<span class="text-stone-400">—</span>';

        var reviewCell = (sub && sub.NhanXetBTC)
          ? ('<div class="text-[11px] text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1 whitespace-pre-line">' + esc(sub.NhanXetBTC) + '</div>')
          : '<span class="text-stone-400 text-[11px]">—</span>';

        var rowActs =
          '<div class="flex items-center justify-center gap-1 flex-wrap">' +
            (sub
              ? '<button type="button" onclick="openReviewCampReportModal(\'' + esc(req.MaYeuCau) + '\', \'' + esc(mc) + '\')" class="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-[11px] font-extrabold">✔ Duyệt / Nhận xét</button>'
              : '') +
            '<button type="button" onclick="openSubmitCampReportModal(\'' + esc(req.MaYeuCau) + '\', \'' + esc(mc) + '\')" class="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-800 text-[11px] font-bold">' + (sub ? 'Cập nhật' : '+ Nộp hộ') + '</button>' +
          '</div>';

        return '<tr class="hover:bg-stone-50/80">' +
          '<td data-label="STT" class="py-2 px-2.5 text-center text-stone-500">' + (rIdx + 1) + '</td>' +
          '<td data-label="Tiểu trại" class="py-2 px-2.5 whitespace-nowrap">' +
            '<span class="px-2 py-0.5 rounded text-white font-extrabold text-[11px] mr-1.5" style="background:' + esc(cObj.MaMauAo || '#b91c1c') + '">' + esc(mc) + '</span>' +
            '<span class="font-bold text-slate-800">' + esc(cObj.TenTrai || mc) + '</span>' +
          '</td>' +
          '<td data-label="Trạng thái" class="py-2 px-2.5 text-center whitespace-nowrap">' + stBadge + '</td>' +
          '<td data-label="Ghi chú báo cáo" class="py-2 px-2.5">' + noteCell + '</td>' +
          '<td data-label="Tệp đính kèm" class="py-2 px-2.5">' + fileCell + '</td>' +
          '<td data-label="Người nộp" class="py-2 px-2.5">' + submitterCell + '</td>' +
          '<td data-label="Nhận xét BTC" class="py-2 px-2.5">' + reviewCell + '</td>' +
          '<td data-label="Thao tác" class="py-2 px-2.5 text-center whitespace-nowrap mob-actions-wrap">' + rowActs + '</td>' +
        '</tr>';
      }).join('');

      bodyHtml =
        '<div class="mt-3 pt-3 border-t border-stone-200/90 space-y-3">' +
          '<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">' +
            '<div class="flex items-center gap-2 flex-wrap">' +
              '<span class="font-extrabold text-slate-800">Tiến độ nộp: <span class="text-red-700">' + submittedInTarget + '/' + targets.length + ' Tiểu trại</span> (' + pctDone + '%)</span>' +
              (missingCampCodes.length > 0
                ? ('<span class="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg">Chưa nộp: <b>' + esc(missingCampCodes.join(', ')) + '</b></span>')
                : '<span class="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg font-bold">✓ Tất cả Tiểu trại trong phạm vi đã nộp đủ!</span>') +
            '</div>' +
            '<button type="button" onclick="toggleExpandReportReqCard(\'' + esc(req.MaYeuCau) + '\')" class="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-slate-800 font-extrabold text-[11px] self-start sm:self-auto">' +
              (isExpanded ? '▲ Thu gọn danh sách bài nộp' : ('▼ Xem chi tiết ' + displayCamps.length + ' Tiểu trại')) +
            '</button>' +
          '</div>' +
          '<div class="w-full h-2 rounded-full bg-stone-200 overflow-hidden">' +
            '<div class="h-full bg-gradient-to-r from-red-600 to-emerald-600 transition-all" style="width:' + pctDone + '%"></div>' +
          '</div>' +
          (isExpanded
            ? ('<div class="overflow-x-auto rounded-xl border border-stone-200 bg-white">' +
                '<table class="w-full text-xs text-left mobile-card-table">' +
                  '<thead class="bg-stone-100 text-slate-700 font-extrabold uppercase text-[10.5px] border-b border-stone-200">' +
                    '<tr>' +
                      '<th class="py-2.5 px-2.5 text-center w-10">#</th>' +
                      '<th class="py-2.5 px-2.5">Tiểu trại</th>' +
                      '<th class="py-2.5 px-2.5 text-center">Trạng thái</th>' +
                      '<th class="py-2.5 px-2.5">Ghi chú của Tiểu trại</th>' +
                      '<th class="py-2.5 px-2.5">Tệp báo cáo đã tải lên</th>' +
                      '<th class="py-2.5 px-2.5">Người nộp &amp; Thời gian</th>' +
                      '<th class="py-2.5 px-2.5">Nhận xét từ BTC</th>' +
                      '<th class="py-2.5 px-2.5 text-center">Thao tác</th>' +
                    '</tr>' +
                  '</thead>' +
                  '<tbody class="divide-y divide-stone-200">' + rowsHtml + '</tbody>' +
                '</table>' +
              '</div>')
            : '') +
        '</div>';
    } else {
      // Giao diện dành cho Trại trưởng, Trại phó, Thành viên BTC phụ trách trại
      var mySubmissionCards = displayCamps.map(function (mc) {
        var cObj = campMap[mc] || { MaTrai: mc, TenTrai: mc, MaMauAo: '#b91c1c' };
        var sub = findCampSubmissionForRequest(req.MaYeuCau, mc);
        var btnDisabled = !canStillSubmit;
        var submitBtnHtml = btnDisabled
          ? '<span class="px-3 py-2 rounded-xl bg-stone-200 text-stone-500 text-xs font-bold cursor-not-allowed">🔒 Đã đóng nhận báo cáo</span>'
          : ('<button type="button" onclick="openSubmitCampReportModal(\'' + esc(req.MaYeuCau) + '\', \'' + esc(mc) + '\')" class="px-4 py-2 rounded-xl ' +
              (sub ? 'bg-amber-500 hover:bg-amber-600 text-white' : 'bg-gradient-to-r from-red-700 to-red-600 hover:from-red-800 hover:to-red-700 text-white') +
              ' text-xs font-extrabold shadow-sm inline-flex items-center gap-1.5">' +
              '<span>' + (sub ? '✏️ Cập nhật Ghi chú / Tải lại File' : '📤 Nộp báo cáo (Ghi chú & Tải file)') + '</span>' +
            '</button>');

        if (!sub) {
          return (
            '<div class="rounded-2xl border border-amber-300 bg-amber-50/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">' +
              '<div class="space-y-1">' +
                '<div class="flex items-center gap-2 flex-wrap">' +
                  '<span class="px-2 py-0.5 rounded text-white font-extrabold text-[11px]" style="background:' + esc(cObj.MaMauAo || '#b91c1c') + '">' + esc(mc) + '</span>' +
                  '<span class="font-extrabold text-slate-900 text-xs">' + esc(cObj.TenTrai || mc) + '</span>' +
                  '<span class="px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[10.5px] font-extrabold">⚠ Chưa nộp báo cáo này</span>' +
                '</div>' +
                '<div class="text-[11.5px] text-amber-950">Bấm nút nộp báo cáo để điền ghi chú và tải tệp báo cáo của Tiểu trại lên hệ thống.</div>' +
              '</div>' +
              '<div class="shrink-0">' + submitBtnHtml + '</div>' +
            '</div>'
          );
        }

        var subBadge = sub.TrangThaiNop === 'Đã duyệt'
          ? '<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10.5px] font-extrabold">✓ BTC đã duyệt</span>'
          : (sub.TrangThaiNop === 'Cần bổ sung'
            ? '<span class="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10.5px] font-extrabold">⚠ BTC yêu cầu bổ sung</span>'
            : (sub.TrangThaiNop === 'Nộp trễ'
              ? '<span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10.5px] font-extrabold">⏰ Đã nộp (Nộp trễ)</span>'
              : '<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10.5px] font-extrabold">✓ Đã nộp thành công</span>'));

        return (
          '<div class="rounded-2xl border border-emerald-300 bg-emerald-50/40 p-3.5 space-y-2.5">' +
            '<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">' +
              '<div class="flex items-center gap-2 flex-wrap">' +
                '<span class="px-2 py-0.5 rounded text-white font-extrabold text-[11px]" style="background:' + esc(cObj.MaMauAo || '#b91c1c') + '">' + esc(mc) + '</span>' +
                '<span class="font-extrabold text-slate-900 text-xs">' + esc(cObj.TenTrai || mc) + '</span>' +
                subBadge +
              '</div>' +
              '<div class="shrink-0">' + submitBtnHtml + '</div>' +
            '</div>' +
            '<div class="grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs bg-white rounded-xl p-3 border border-stone-200">' +
              '<div class="md:col-span-7 space-y-1">' +
                '<div class="text-[10.5px] font-extrabold uppercase text-stone-500">📝 Ghi chú báo cáo đã gửi:</div>' +
                '<div class="text-slate-800 whitespace-pre-line leading-relaxed">' + (sub.GhiChu ? esc(sub.GhiChu) : '<span class="text-stone-400 italic">Không có ghi chú văn bản</span>') + '</div>' +
              '</div>' +
              '<div class="md:col-span-5 space-y-1.5 md:border-l md:border-stone-200 md:pl-3">' +
                '<div class="text-[10.5px] font-extrabold uppercase text-stone-500">📎 Tệp báo cáo đã tải lên:</div>' +
                (sub.LinkFile
                  ? ('<a href="' + esc(sub.LinkFile) + '" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 font-extrabold text-xs break-all">' +
                      '<span>' + esc(sub.TenFile || 'Xem tệp báo cáo trên Drive') + ' ↗</span>' +
                      (sub.DungLuongKB ? ('<span class="text-[10px] text-blue-600">(' + esc(formatFileSizeKbLabel(sub.DungLuongKB)) + ')</span>') : '') +
                    '</a>')
                  : '<div class="text-stone-400">Không đính kèm tệp</div>') +
                '<div class="text-[11px] text-stone-500">Người nộp: <b>' + esc(sub.NguoiNop || '—') + '</b> (' + esc(sub.VaiTroNguoiNop || '') + ') • Lúc: <b>' + esc(sub.ThoiGianNop || '—') + '</b></div>' +
              '</div>' +
            '</div>' +
            (sub.NhanXetBTC
              ? ('<div class="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs text-amber-950">' +
                  '<b>💬 Phản hồi / Nhận xét từ Ban Tổ chức:</b> ' + esc(sub.NhanXetBTC) +
                '</div>')
              : '') +
          '</div>'
        );
      }).join('');

      bodyHtml = '<div class="mt-3 pt-3 border-t border-stone-200/90 space-y-2.5">' + mySubmissionCards + '</div>';
    }

    return (
      '<div class="rounded-2xl bg-white border-2 ' + (isLocked ? 'border-stone-200 opacity-95' : 'border-amber-200/90 shadow-sm') + ' p-4 sm:p-5">' +
        '<div class="flex flex-col lg:flex-row lg:items-start justify-between gap-3">' +
          '<div class="space-y-1.5 flex-1 min-w-0">' +
            '<div class="flex items-center gap-2 flex-wrap">' +
              '<span class="px-2 py-0.5 rounded-md bg-red-800 text-amber-200 text-[10.5px] font-black">' + esc(req.MaYeuCau) + '</span>' +
              statusPill +
              '<span class="text-xs font-bold text-red-700 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full">⏰ Hạn nộp: ' + esc(formatReportDeadlineDisplay(req.HanNop)) + '</span>' +
              '<span class="text-[11px] text-stone-500">Phạm vi: <b>' + (String(req.PhamViTrai || 'ALL').toUpperCase() === 'ALL' ? 'Tất cả 15 Tiểu trại' : esc(req.PhamViTrai)) + '</b></span>' +
            '</div>' +
            '<h3 class="text-sm sm:text-base font-black text-slate-900 leading-snug">' + esc(req.TieuDe) + '</h3>' +
            (req.GhiChuYeuCau
              ? ('<div class="text-xs text-slate-700 bg-stone-50 border border-stone-200/90 rounded-xl p-3 whitespace-pre-line leading-relaxed">' + esc(req.GhiChuYeuCau) + '</div>')
              : '') +
            templateAttachmentHtml +
            '<div class="text-[11px] text-stone-400 pt-0.5">Phát hành bởi: <b class="text-stone-600">' + esc(req.NguoiTao || 'Ban Tổ chức') + '</b>' + (req.ThoiGianTao ? (' • Lúc ' + esc(req.ThoiGianTao)) : '') + '</div>' +
          '</div>' +
          managerActionBtns +
        '</div>' +
        bodyHtml +
      '</div>'
    );
  }).join('');

  refreshIcons();
}
window.renderReportsModule = renderReportsModule;

// --- ĐỌC FILE ĐÍNH KÈM BÁO CÁO BẰNG FILEREADER (TỐI ĐA 15MB) ---
function readReportAttachmentInput_(fileInput, targetKind) {
  if (!fileInput || !fileInput.files || !fileInput.files[0]) return;
  var file = fileInput.files[0];
  if (file.size > REPORT_MAX_FILE_BYTES) {
    showToast('Dung lượng tệp vượt quá 15MB! Vui lòng nén nhỏ hơn hoặc dán Link Google Drive.', 'error');
    fileInput.value = '';
    return;
  }
  var sizeKB = Math.max(1, Math.round(file.size / 1024));
  var lblId = targetKind === 'template' ? 'lblRepReqTemplateFileState' : 'lblRepSubFileState';
  var clearBtnId = targetKind === 'template' ? 'btnClearRepReqTemplateFile' : 'btnClearRepSubFile';
  var lblEl = document.getElementById(lblId);
  if (lblEl) {
    lblEl.innerHTML = '<span class="text-blue-700 font-bold">⏳ Đang đọc tệp "' + esc(file.name) + '" (' + formatFileSizeKbLabel(sizeKB) + ')...</span>';
  }
  var reader = new FileReader();
  reader.onload = function (ev) {
    var meta = {
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      sizeKB: sizeKB,
      dataUrl: String(ev.target.result || '')
    };
    if (targetKind === 'template') {
      PENDING_REPORT_TEMPLATE_UPLOAD = meta;
    } else {
      PENDING_REPORT_SUBMIT_UPLOAD = meta;
    }
    if (lblEl) {
      lblEl.innerHTML = '<span class="text-emerald-800 font-extrabold">✓ Đã chọn tệp: ' + esc(file.name) + '</span> <span class="text-stone-500">(' + formatFileSizeKbLabel(sizeKB) + ' – Sẵn sàng tải lên Google Drive)</span>';
    }
    var clearBtn = document.getElementById(clearBtnId);
    if (clearBtn) clearBtn.classList.remove('hidden');
  };
  reader.onerror = function () {
    showToast('Không đọc được tệp đã chọn, vui lòng thử lại!', 'error');
    fileInput.value = '';
  };
  reader.readAsDataURL(file);
}

function onPickReportTemplateFile(inp) {
  readReportAttachmentInput_(inp, 'template');
}
window.onPickReportTemplateFile = onPickReportTemplateFile;

function clearPendingReportTemplateFile() {
  PENDING_REPORT_TEMPLATE_UPLOAD = null;
  var inp = document.getElementById('inpRepReqTemplateFile');
  if (inp) inp.value = '';
  var lbl = document.getElementById('lblRepReqTemplateFileState');
  if (lbl) lbl.innerHTML = 'Chưa chọn tệp mới từ máy (Hỗ trợ PDF, Word, Excel, PowerPoint, Ảnh, ZIP tối đa 15MB).';
  var btn = document.getElementById('btnClearRepReqTemplateFile');
  if (btn) btn.classList.add('hidden');
}
window.clearPendingReportTemplateFile = clearPendingReportTemplateFile;

function onPickReportSubmitFile(inp) {
  readReportAttachmentInput_(inp, 'submit');
}
window.onPickReportSubmitFile = onPickReportSubmitFile;

function clearPendingReportSubmitFile() {
  PENDING_REPORT_SUBMIT_UPLOAD = null;
  var inp = document.getElementById('inpRepSubFile');
  if (inp) inp.value = '';
  var lbl = document.getElementById('lblRepSubFileState');
  if (lbl) lbl.innerHTML = 'Bấm vào khung này để chọn tệp báo cáo từ điện thoại hoặc máy tính (PDF, Word, Excel, PPT, Ảnh, ZIP... tối đa 15MB).';
  var btn = document.getElementById('btnClearRepSubFile');
  if (btn) btn.classList.add('hidden');
}
window.clearPendingReportSubmitFile = clearPendingReportSubmitFile;

function applyReportRequestPreset(presetIdx) {
  var p = REPORT_REQUEST_PRESETS[presetIdx];
  if (!p) return;
  var tEl = document.getElementById('inpRepReqTitle');
  var nEl = document.getElementById('inpRepReqNote');
  if (tEl) tEl.value = p.title;
  if (nEl) nEl.value = p.note;
}
window.applyReportRequestPreset = applyReportRequestPreset;

function toggleRepReqAllCampsCheckbox(checked) {
  var wrap = document.getElementById('repReqSpecificCampsGrid');
  if (!wrap) return;
  wrap.classList.toggle('hidden', !!checked);
}
window.toggleRepReqAllCampsCheckbox = toggleRepReqAllCampsCheckbox;

// --- MODAL TẠO / SỬA YÊU CẦU NỘP BÁO CÁO (CHỈ ADMIN & THƯỜNG TRỰC BTC) ---
function openReportRequestModal(editMaYeuCau) {
  if (!canManageReportRequests()) {
    showToast('Chỉ Admin và Thường trực Ban Tổ chức mới có quyền tạo hoặc chỉnh sửa yêu cầu nộp báo cáo!', 'error');
    return;
  }
  PENDING_REPORT_TEMPLATE_UPLOAD = null;
  var existing = editMaYeuCau
    ? (DB.reportRequests || []).find(function (r) { return r.MaYeuCau === editMaYeuCau; })
    : null;

  var isAllScope = !existing || !existing.PhamViTrai || String(existing.PhamViTrai).toUpperCase() === 'ALL';
  var selectedSet = {};
  if (existing && !isAllScope) {
    parseReportTargetCamps(existing.PhamViTrai).forEach(function (c) { selectedSet[c] = true; });
  }

  var presetsHtml = !existing
    ? ('<div class="space-y-1.5">' +
        '<div class="text-[11px] font-extrabold text-stone-500 uppercase">⚡ Chọn nhanh mẫu yêu cầu báo cáo phổ biến (hoặc tự nhập bên dưới):</div>' +
        '<div class="flex items-center gap-1.5 flex-wrap">' +
          REPORT_REQUEST_PRESETS.map(function (p, idx) {
            return '<button type="button" onclick="applyReportRequestPreset(' + idx + ')" class="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 text-[11px] font-bold">' + esc(p.label) + '</button>';
          }).join('') +
        '</div>' +
      '</div>')
    : '';

  var campsCheckboxesHtml = (DB.camps || []).map(function (c) {
    var chk = isAllScope || !!selectedSet[c.MaTrai];
    return '<label class="flex items-center gap-1.5 p-2 rounded-xl border border-stone-200 bg-white text-[11.5px] font-semibold cursor-pointer hover:border-red-400">' +
      '<input type="checkbox" name="chkRepReqCamp" value="' + esc(c.MaTrai) + '" ' + (chk ? 'checked' : '') + ' class="accent-red-700 w-3.5 h-3.5">' +
      '<span class="truncate"><b>' + esc(c.MaTrai) + '</b> – ' + esc(c.TenTrai) + '</span>' +
    '</label>';
  }).join('');

  var defaultDeadline = existing ? (existing.HanNop || '') : '2026-12-28T21:00';
  var allowLateChecked = !existing || String(existing.ChoPhepNopTre || 'TRUE').toUpperCase() !== 'FALSE';
  var isOpenStatus = !existing || String(existing.TrangThai || 'Đang mở') !== 'Đã khóa';

  var bodyHtml =
    '<div class="space-y-3.5 text-xs">' +
      presetsHtml +
      '<div>' +
        '<label class="block font-extrabold text-slate-800 mb-1">1. Tiêu đề yêu cầu nộp báo cáo <span class="text-red-600">*</span></label>' +
        '<input id="inpRepReqTitle" type="text" value="' + esc(existing ? existing.TieuDe : '') + '" placeholder="VD: Báo cáo danh sách nhân sự & phương án dựng cổng trại..." class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-red-600 focus:outline-none font-bold text-slate-900">' +
      '</div>' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' +
        '<div>' +
          '<label class="block font-extrabold text-slate-800 mb-1">2. Hạn chót nộp báo cáo</label>' +
          '<input id="inpRepReqDeadline" type="datetime-local" value="' + esc(defaultDeadline) + '" class="w-full px-3 py-2 rounded-xl border border-stone-300 focus:border-red-600 focus:outline-none font-semibold text-slate-800">' +
        '</div>' +
        '<div class="space-y-1.5 pt-1 sm:pt-5">' +
          '<label class="flex items-center gap-2 cursor-pointer font-bold text-slate-800">' +
            '<input id="chkRepReqAllowLate" type="checkbox" ' + (allowLateChecked ? 'checked' : '') + ' class="w-4 h-4 accent-red-700">' +
            '<span>Cho phép nộp bổ sung sau hạn chót (gắn nhãn Nộp trễ)</span>' +
          '</label>' +
          '<label class="flex items-center gap-2 cursor-pointer font-bold text-emerald-800">' +
            '<input id="chkRepReqOpenStatus" type="checkbox" ' + (isOpenStatus ? 'checked' : '') + ' class="w-4 h-4 accent-emerald-600">' +
            '<span>Mở cổng nhận bài nộp ngay</span>' +
          '</label>' +
        '</div>' +
      '</div>' +
      '<div>' +
        '<label class="block font-extrabold text-slate-800 mb-1">3. Phạm vi Tiểu trại phải nộp báo cáo</label>' +
        '<label class="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 font-extrabold text-red-900 cursor-pointer">' +
          '<input id="chkRepReqAllCamps" type="checkbox" ' + (isAllScope ? 'checked' : '') + ' onchange="toggleRepReqAllCampsCheckbox(this.checked)" class="w-4 h-4 accent-red-700">' +
          '<span>Áp dụng cho toàn bộ 15 Tiểu trại (TT01 – TT15)</span>' +
        '</label>' +
        '<div id="repReqSpecificCampsGrid" class="' + (isAllScope ? 'hidden ' : '') + 'mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto p-2 rounded-xl bg-stone-50 border border-stone-200">' +
          campsCheckboxesHtml +
        '</div>' +
      '</div>' +
      '<div>' +
        '<label class="block font-extrabold text-slate-800 mb-1">4. Ghi chú / Hướng dẫn chi tiết của Ban Tổ chức</label>' +
        '<textarea id="inpRepReqNote" rows="3" placeholder="Nhập yêu cầu nội dung báo cáo, định dạng tệp cần nộp, lưu ý cho Trại trưởng / Trại phó / Thành viên BTC phụ trách trại..." class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-red-600 focus:outline-none leading-relaxed">' + esc(existing ? (existing.GhiChuYeuCau || '') : '') + '</textarea>' +
      '</div>' +
      '<div class="space-y-2">' +
        '<div class="flex items-center justify-between gap-2">' +
          '<label class="font-extrabold text-slate-800">5. Đính kèm tệp biểu mẫu / hướng dẫn của BTC (tùy chọn)</label>' +
          '<button type="button" id="btnClearRepReqTemplateFile" onclick="clearPendingReportTemplateFile()" class="hidden text-[11px] font-extrabold text-rose-700 hover:underline">✕ Bỏ tệp vừa chọn</button>' +
        '</div>' +
        (existing && existing.LinkFileMau
          ? ('<div class="px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-2">' +
              '<span class="text-blue-900">Biểu mẫu hiện tại: <a href="' + esc(existing.LinkFileMau) + '" target="_blank" rel="noopener noreferrer" class="font-extrabold underline">' + esc(existing.TenFileMau || 'Mở tệp ↗') + '</a></span>' +
            '</div>')
          : '') +
        '<label for="inpRepReqTemplateFile" class="report-file-dropzone block rounded-2xl p-3.5 text-center cursor-pointer">' +
          '<input id="inpRepReqTemplateFile" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.jpg,.jpeg,.png,.webp,.zip,.rar,.7z,.txt" onchange="onPickReportTemplateFile(this)" class="hidden">' +
          '<div class="font-extrabold text-red-800">📎 Bấm để tải tệp biểu mẫu từ máy lên Google Drive</div>' +
          '<div id="lblRepReqTemplateFileState" class="text-[11px] text-stone-600 mt-0.5">Chưa chọn tệp mới từ máy (Hỗ trợ PDF, Word, Excel, PowerPoint, Ảnh, ZIP tối đa 15MB).</div>' +
        '</label>' +
        '<input id="inpRepReqTemplateUrl" type="url" value="' + esc(existing && !existing.FileIdMau ? (existing.LinkFileMau || '') : '') + '" placeholder="Hoặc dán đường dẫn Google Drive / Google Docs biểu mẫu có sẵn (nếu không tải tệp từ máy)..." class="w-full px-3 py-2 rounded-xl border border-stone-300 focus:border-red-600 focus:outline-none text-xs">' +
      '</div>' +
    '</div>';

  var footerHtml =
    '<button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-slate-800 text-xs font-bold">Hủy</button>' +
    '<button type="button" id="btnConfirmSaveRepReq" onclick="saveReportRequestModal(\'' + esc(existing ? existing.MaYeuCau : '') + '\')" class="px-5 py-2 rounded-xl bg-gradient-to-r from-red-700 to-red-600 hover:from-red-800 hover:to-red-700 text-white text-xs font-extrabold shadow-md">' +
      (existing ? '💾 Lưu cập nhật yêu cầu' : '🚀 Phát hành yêu cầu nộp báo cáo') +
    '</button>';

  openModal(existing ? ('Chỉnh sửa Yêu cầu Báo cáo – ' + existing.MaYeuCau) : 'Tạo Yêu cầu Nộp Báo cáo mới (Admin / Thường trực BTC)', bodyHtml, footerHtml, 'max-w-2xl');
  refreshIcons();
}
window.openReportRequestModal = openReportRequestModal;

function saveReportRequestModal(editMaYeuCau) {
  if (!canManageReportRequests()) return;
  var title = String((document.getElementById('inpRepReqTitle') || {}).value || '').trim();
  if (!title) {
    showToast('Vui lòng nhập Tiêu đề yêu cầu nộp báo cáo!', 'error');
    return;
  }
  var deadline = String((document.getElementById('inpRepReqDeadline') || {}).value || '').trim();
  var allowLate = !!(document.getElementById('chkRepReqAllowLate') || {}).checked;
  var isOpen = !!(document.getElementById('chkRepReqOpenStatus') || {}).checked;
  var allCampsChecked = !!(document.getElementById('chkRepReqAllCamps') || {}).checked;
  var phamVi = 'ALL';
  if (!allCampsChecked) {
    var picked = [];
    document.querySelectorAll('input[name="chkRepReqCamp"]:checked').forEach(function (cb) {
      picked.push(cb.value);
    });
    if (!picked.length) {
      showToast('Vui lòng chọn ít nhất 01 Tiểu trại trong phạm vi nộp báo cáo!', 'error');
      return;
    }
    phamVi = picked.length === (DB.camps || []).length ? 'ALL' : picked.join(',');
  }
  var note = String((document.getElementById('inpRepReqNote') || {}).value || '').trim();
  var manualUrl = String((document.getElementById('inpRepReqTemplateUrl') || {}).value || '').trim();

  var reqPayload = {
    MaYeuCau: editMaYeuCau || '',
    TieuDe: title,
    GhiChuYeuCau: note,
    HanNop: deadline,
    PhamViTrai: phamVi,
    TrangThai: isOpen ? 'Đang mở' : 'Đã khóa',
    ChoPhepNopTre: allowLate ? 'TRUE' : 'FALSE',
    ExternalLinkMau: manualUrl,
    fileUpload: PENDING_REPORT_TEMPLATE_UPLOAD,
    _userCtx: buildClientUserContext()
  };

  if (isGasRuntime()) {
    var btn = document.getElementById('btnConfirmSaveRepReq');
    if (btn) {
      btn.disabled = true;
      btn.innerText = PENDING_REPORT_TEMPLATE_UPLOAD ? 'Đang tải biểu mẫu lên Drive & lưu...' : 'Đang lưu yêu cầu...';
    }
    callGasWithRetry('saveReportRequestGas', [JSON.stringify(reqPayload)], function (res) {
      if (btn) btn.disabled = false;
      if (!res || !res.success) {
        if (btn) btn.innerText = editMaYeuCau ? '💾 Lưu cập nhật yêu cầu' : '🚀 Phát hành yêu cầu nộp báo cáo';
        showToast((res && res.message) || 'Không thể lưu yêu cầu nộp báo cáo!', 'error');
        return;
      }
      PENDING_REPORT_TEMPLATE_UPLOAD = null;
      if (res.db) applyLoadedGasDb({ db: res.db });
      closeModal();
      renderCurrentAndGlobal();
      showToast(res.message || '✓ Đã lưu yêu cầu nộp báo cáo thành công!');
    }, function (err) {
      if (btn) {
        btn.disabled = false;
        btn.innerText = editMaYeuCau ? '💾 Lưu cập nhật yêu cầu' : '🚀 Phát hành yêu cầu nộp báo cáo';
      }
      showToast('Lỗi máy chủ khi lưu yêu cầu báo cáo: ' + (err && err.message ? err.message : err), 'error');
    }, 0);
    return;
  }

  // Chế độ mô phỏng cục bộ
  if (!Array.isArray(DB.reportRequests)) DB.reportRequests = [];
  var now = nowVNStr();
  var actor = (APP.user && APP.user.fullName) || 'Ban Tổ chức';
  var actorRole = (APP.user && (APP.user.roleName || APP.user.role)) || 'Admin';
  if (editMaYeuCau) {
    var hit = DB.reportRequests.find(function (r) { return r.MaYeuCau === editMaYeuCau; });
    if (hit) {
      hit.TieuDe = title;
      hit.GhiChuYeuCau = note;
      hit.HanNop = deadline;
      hit.PhamViTrai = phamVi;
      hit.TrangThai = isOpen ? 'Đang mở' : 'Đã khóa';
      hit.ChoPhepNopTre = allowLate ? 'TRUE' : 'FALSE';
      if (PENDING_REPORT_TEMPLATE_UPLOAD) {
        hit.TenFileMau = PENDING_REPORT_TEMPLATE_UPLOAD.name;
        hit.LinkFileMau = PENDING_REPORT_TEMPLATE_UPLOAD.dataUrl;
      } else if (manualUrl) {
        hit.TenFileMau = hit.TenFileMau || 'Tài liệu biểu mẫu BTC';
        hit.LinkFileMau = manualUrl;
      }
    }
  } else {
    var newId = 'BC' + String(Date.now()).slice(-6);
    DB.reportRequests.unshift({
      MaYeuCau: newId,
      TieuDe: title,
      GhiChuYeuCau: note,
      HanNop: deadline,
      PhamViTrai: phamVi,
      TrangThai: isOpen ? 'Đang mở' : 'Đã khóa',
      ChoPhepNopTre: allowLate ? 'TRUE' : 'FALSE',
      TenFileMau: PENDING_REPORT_TEMPLATE_UPLOAD ? PENDING_REPORT_TEMPLATE_UPLOAD.name : (manualUrl ? 'Tài liệu biểu mẫu BTC' : ''),
      LinkFileMau: PENDING_REPORT_TEMPLATE_UPLOAD ? PENDING_REPORT_TEMPLATE_UPLOAD.dataUrl : manualUrl,
      FileIdMau: '',
      NguoiTao: actor,
      VaiTroNguoiTao: actorRole,
      ThoiGianTao: now
    });
  }
  PENDING_REPORT_TEMPLATE_UPLOAD = null;
  persistDb();
  closeModal();
  renderCurrentAndGlobal();
  showToast('✓ Đã lưu yêu cầu nộp báo cáo!');
}
window.saveReportRequestModal = saveReportRequestModal;

function toggleLockReportRequest(maYeuCau) {
  if (!canManageReportRequests()) return;
  var req = (DB.reportRequests || []).find(function (r) { return r.MaYeuCau === maYeuCau; });
  if (!req) return;
  var nextStatus = String(req.TrangThai || 'Đang mở') === 'Đã khóa' ? 'Đang mở' : 'Đã khóa';
  var payload = {
    MaYeuCau: req.MaYeuCau,
    TieuDe: req.TieuDe,
    GhiChuYeuCau: req.GhiChuYeuCau || '',
    HanNop: req.HanNop || '',
    PhamViTrai: req.PhamViTrai || 'ALL',
    TrangThai: nextStatus,
    ChoPhepNopTre: req.ChoPhepNopTre || 'TRUE',
    KeepExistingFileMau: true,
    _userCtx: buildClientUserContext()
  };
  if (isGasRuntime()) {
    showToast('Đang cập nhật trạng thái đợt nộp báo cáo...', 'info');
    callGasWithRetry('saveReportRequestGas', [JSON.stringify(payload)], function (res) {
      if (!res || !res.success) {
        showToast((res && res.message) || 'Không cập nhật được trạng thái!', 'error');
        return;
      }
      if (res.db) applyLoadedGasDb({ db: res.db });
      renderCurrentAndGlobal();
      showToast('✓ Đã chuyển trạng thái yêu cầu sang: ' + nextStatus);
    }, function (err) {
      showToast('Lỗi máy chủ: ' + (err && err.message ? err.message : err), 'error');
    }, 0);
    return;
  }
  req.TrangThai = nextStatus;
  persistDb();
  renderCurrentAndGlobal();
  showToast('✓ Đã chuyển trạng thái yêu cầu sang: ' + nextStatus);
}
window.toggleLockReportRequest = toggleLockReportRequest;

function deleteReportRequest(maYeuCau) {
  if (!canManageReportRequests()) return;
  var req = (DB.reportRequests || []).find(function (r) { return r.MaYeuCau === maYeuCau; });
  if (!req) return;
  askActionConfirm(
    'Xóa yêu cầu nộp báo cáo',
    'Bạn có chắc chắn muốn xóa đợt yêu cầu <b>[' + esc(req.MaYeuCau) + '] ' + esc(req.TieuDe) + '</b> không? Dữ liệu bài nộp gắn với đợt này trên bảng tổng hợp cũng sẽ được gỡ bỏ.',
    'Xác nhận xóa',
    function () {
      if (isGasRuntime()) {
        callGasWithRetry('deleteReportRequestGas', [JSON.stringify({ MaYeuCau: maYeuCau, _userCtx: buildClientUserContext() })], function (res) {
          if (!res || !res.success) {
            showToast((res && res.message) || 'Không xóa được yêu cầu!', 'error');
            return;
          }
          if (res.db) applyLoadedGasDb({ db: res.db });
          renderCurrentAndGlobal();
          showToast(res.message || '✓ Đã xóa yêu cầu nộp báo cáo!');
        }, function (err) {
          showToast('Lỗi máy chủ khi xóa yêu cầu: ' + (err && err.message ? err.message : err), 'error');
        }, 0);
        return;
      }
      DB.reportRequests = (DB.reportRequests || []).filter(function (r) { return r.MaYeuCau !== maYeuCau; });
      DB.reportSubmissions = (DB.reportSubmissions || []).filter(function (s) { return s.MaYeuCau !== maYeuCau; });
      persistDb();
      renderCurrentAndGlobal();
      showToast('✓ Đã xóa yêu cầu nộp báo cáo!');
    }
  );
}
window.deleteReportRequest = deleteReportRequest;

// --- MODAL NỘP BÁO CÁO (TRẠI TRƯỞNG, TRẠI PHÓ, TV BTC PHỤ TRÁCH TRẠI, ADMIN, THƯỜNG TRỰC BTC) ---
function openSubmitCampReportModal(maYeuCau, preselectedCamp) {
  if (!canAccessReportsModule()) {
    showToast('Tài khoản của bạn không có quyền nộp báo cáo!', 'error');
    return;
  }
  var req = (DB.reportRequests || []).find(function (r) { return r.MaYeuCau === maYeuCau; });
  if (!req) return;

  var isManager = canManageReportRequests();
  var targets = parseReportTargetCamps(req.PhamViTrai);
  var mySubmittable = getReportSubmittableCamps().filter(function (mc) {
    return targets.indexOf(mc) !== -1;
  });

  if (!mySubmittable.length) {
    showToast('Yêu cầu báo cáo này không áp dụng cho Tiểu trại bạn phụ trách!', 'error');
    return;
  }

  var chosenCamp = (preselectedCamp && mySubmittable.indexOf(preselectedCamp) !== -1)
    ? preselectedCamp
    : mySubmittable[0];

  if (!isManager) {
    var isLocked = String(req.TrangThai || 'Đang mở') === 'Đã khóa';
    var pastDl = isReportRequestPastDeadline(req);
    var allowLate = String(req.ChoPhepNopTre || 'TRUE').toUpperCase() !== 'FALSE';
    if (isLocked || (pastDl && !allowLate)) {
      showToast('Đợt yêu cầu báo cáo này hiện đã khóa hoặc hết hạn nộp!', 'error');
      return;
    }
  }

  PENDING_REPORT_SUBMIT_UPLOAD = null;
  var campMap = {};
  (DB.camps || []).forEach(function (c) { campMap[c.MaTrai] = c; });
  var existingSub = findCampSubmissionForRequest(maYeuCau, chosenCamp);

  var campOptionsHtml = mySubmittable.map(function (mc) {
    var cObj = campMap[mc] || { MaTrai: mc, TenTrai: mc };
    return '<option value="' + esc(mc) + '" ' + (mc === chosenCamp ? 'selected' : '') + '>' + esc(mc + ' – ' + cObj.TenTrai) + '</option>';
  }).join('');

  var bodyHtml =
    '<div class="space-y-3.5 text-xs">' +
      '<div class="rounded-2xl bg-amber-50/90 border border-amber-200 p-3 space-y-1">' +
        '<div class="flex items-center justify-between gap-2 flex-wrap">' +
          '<span class="px-2 py-0.5 rounded bg-red-800 text-amber-200 text-[10.5px] font-black">' + esc(req.MaYeuCau) + '</span>' +
          '<span class="text-[11px] font-extrabold text-red-700">⏰ Hạn nộp: ' + esc(formatReportDeadlineDisplay(req.HanNop)) + '</span>' +
        '</div>' +
        '<div class="font-black text-slate-900 text-sm">' + esc(req.TieuDe) + '</div>' +
        (req.GhiChuYeuCau ? ('<div class="text-slate-700 whitespace-pre-line pt-0.5">' + esc(req.GhiChuYeuCau) + '</div>') : '') +
        (req.LinkFileMau
          ? ('<div class="pt-1"><a href="' + esc(req.LinkFileMau) + '" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-blue-700 font-extrabold hover:underline">📥 Tải biểu mẫu đính kèm của BTC (' + esc(req.TenFileMau || 'Biểu mẫu') + ') ↗</a></div>')
          : '') +
      '</div>' +
      '<div>' +
        '<label class="block font-extrabold text-slate-800 mb-1">1. Tiểu trại nộp báo cáo <span class="text-red-600">*</span></label>' +
        '<select id="selRepSubCamp" onchange="onSwitchCampInSubmitReportModal(\'' + esc(req.MaYeuCau) + '\', this.value)" ' + (mySubmittable.length <= 1 ? 'disabled ' : '') + 'class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white font-extrabold text-slate-900">' +
          campOptionsHtml +
        '</select>' +
      '</div>' +
      '<div>' +
        '<label class="block font-extrabold text-slate-800 mb-1">2. Ghi chú / Nội dung tóm tắt báo cáo gửi Ban Tổ chức</label>' +
        '<textarea id="inpRepSubNote" rows="4" placeholder="Nhập ghi chú báo cáo, tóm tắt số liệu, tiến độ thực hiện hoặc kiến nghị của Tiểu trại gửi Ban Tổ chức..." class="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-red-600 focus:outline-none leading-relaxed">' + esc(existingSub ? (existingSub.GhiChu || '') : '') + '</textarea>' +
      '</div>' +
      '<div class="space-y-2">' +
        '<div class="flex items-center justify-between gap-2">' +
          '<label class="font-extrabold text-slate-800">3. Tải tệp báo cáo đính kèm lên hệ thống</label>' +
          '<button type="button" id="btnClearRepSubFile" onclick="clearPendingReportSubmitFile()" class="hidden text-[11px] font-extrabold text-rose-700 hover:underline">✕ Chọn lại tệp khác</button>' +
        '</div>' +
        (existingSub && existingSub.LinkFile
          ? ('<div class="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between gap-2 flex-wrap">' +
              '<span>✓ Tệp đã nộp hiện tại: <a href="' + esc(existingSub.LinkFile) + '" target="_blank" rel="noopener noreferrer" class="font-extrabold text-blue-700 underline">' + esc(existingSub.TenFile || 'Xem tệp đã nộp ↗') + '</a></span>' +
              '<span class="text-[10.5px] text-stone-500">Chọn tệp mới bên dưới nếu muốn thay thế</span>' +
            '</div>')
          : '') +
        '<label for="inpRepSubFile" class="report-file-dropzone block rounded-2xl p-4 text-center cursor-pointer">' +
          '<input id="inpRepSubFile" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.jpg,.jpeg,.png,.webp,.zip,.rar,.7z,.txt" onchange="onPickReportSubmitFile(this)" class="hidden">' +
          '<div class="w-10 h-10 rounded-xl bg-red-100 text-red-700 mx-auto flex items-center justify-center mb-1.5"><i data-lucide="upload-cloud" class="w-5 h-5"></i></div>' +
          '<div class="font-extrabold text-red-800 text-xs sm:text-sm">Bấm để chọn Tệp Báo cáo tải lên</div>' +
          '<div id="lblRepSubFileState" class="text-[11px] text-stone-600 mt-1">Bấm vào khung này để chọn tệp báo cáo từ điện thoại hoặc máy tính (PDF, Word, Excel, PPT, Ảnh, ZIP... tối đa 15MB).</div>' +
        '</label>' +
        '<input id="inpRepSubExternalLink" type="url" value="' + esc(existingSub && !existingSub.FileId ? (existingSub.LinkFile || '') : '') + '" placeholder="Tùy chọn: Dán đường dẫn Google Drive / Docs ngoài (nếu nộp thư mục video/ảnh nặng > 15MB)..." class="w-full px-3 py-2 rounded-xl border border-stone-300 focus:border-red-600 focus:outline-none text-xs">' +
      '</div>' +
    '</div>';

  var footerHtml =
    '<button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-slate-800 text-xs font-bold">Hủy</button>' +
    '<button type="button" id="btnConfirmSubmitCampReport" onclick="confirmSubmitCampReport(\'' + esc(req.MaYeuCau) + '\')" class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-700 to-red-600 hover:from-red-800 hover:to-red-700 text-white text-xs font-extrabold shadow-md">' +
      (existingSub ? '💾 Cập nhật báo cáo Tiểu trại' : '📤 Xác nhận Nộp báo cáo') +
    '</button>';

  openModal('Nộp Báo cáo Tiểu trại – ' + chosenCamp, bodyHtml, footerHtml, 'max-w-xl');
  refreshIcons();
}
window.openSubmitCampReportModal = openSubmitCampReportModal;

function onSwitchCampInSubmitReportModal(maYeuCau, nextCamp) {
  openSubmitCampReportModal(maYeuCau, nextCamp);
}
window.onSwitchCampInSubmitReportModal = onSwitchCampInSubmitReportModal;

function confirmSubmitCampReport(maYeuCau) {
  var req = (DB.reportRequests || []).find(function (r) { return r.MaYeuCau === maYeuCau; });
  if (!req) return;
  var maTrai = String((document.getElementById('selRepSubCamp') || {}).value || '').trim();
  if (!canUserSubmitReportForCamp(maTrai)) {
    showToast('Bạn chỉ được phép nộp báo cáo cho Tiểu trại mình phụ trách!', 'error');
    return;
  }
  var note = String((document.getElementById('inpRepSubNote') || {}).value || '').trim();
  var extLink = String((document.getElementById('inpRepSubExternalLink') || {}).value || '').trim();
  var existingSub = findCampSubmissionForRequest(maYeuCau, maTrai);

  if (!PENDING_REPORT_SUBMIT_UPLOAD && !extLink && !(existingSub && existingSub.LinkFile) && !note) {
    showToast('Vui lòng tải lên tệp báo cáo hoặc nhập nội dung ghi chú báo cáo trước khi nộp!', 'error');
    return;
  }

  var payload = {
    MaYeuCau: maYeuCau,
    MaTrai: maTrai,
    GhiChu: note,
    ExternalLink: extLink,
    fileUpload: PENDING_REPORT_SUBMIT_UPLOAD,
    _userCtx: buildClientUserContext()
  };

  if (isGasRuntime()) {
    var btn = document.getElementById('btnConfirmSubmitCampReport');
    if (btn) {
      btn.disabled = true;
      btn.innerText = PENDING_REPORT_SUBMIT_UPLOAD
        ? ('Đang tải tệp (' + formatFileSizeKbLabel(PENDING_REPORT_SUBMIT_UPLOAD.sizeKB) + ') lên Google Drive...')
        : 'Đang lưu báo cáo...';
    }
    callGasWithRetry('submitCampReportGas', [JSON.stringify(payload)], function (res) {
      if (btn) btn.disabled = false;
      if (!res || !res.success) {
        if (btn) btn.innerText = existingSub ? '💾 Cập nhật báo cáo Tiểu trại' : '📤 Xác nhận Nộp báo cáo';
        showToast((res && res.message) || 'Không thể nộp báo cáo, vui lòng thử lại!', 'error');
        return;
      }
      PENDING_REPORT_SUBMIT_UPLOAD = null;
      if (res.db) applyLoadedGasDb({ db: res.db });
      closeModal();
      renderCurrentAndGlobal();
      showToast(res.message || ('✓ Đã nộp báo cáo của ' + maTrai + ' thành công!'));
    }, function (err) {
      if (btn) {
        btn.disabled = false;
        btn.innerText = existingSub ? '💾 Cập nhật báo cáo Tiểu trại' : '📤 Xác nhận Nộp báo cáo';
      }
      showToast('Lỗi kết nối khi tải báo cáo lên máy chủ: ' + (err && err.message ? err.message : err), 'error');
    }, 0);
    return;
  }

  // Chế độ mô phỏng cục bộ
  if (!Array.isArray(DB.reportSubmissions)) DB.reportSubmissions = [];
  var campObj = (DB.camps || []).find(function (c) { return c.MaTrai === maTrai; }) || { TenTrai: maTrai };
  var isLate = isReportRequestPastDeadline(req);
  var statusLabel = isLate ? 'Nộp trễ' : 'Đã nộp';
  var now = nowVNStr();
  var actorName = (APP.user && APP.user.fullName) || 'Ban điều hành trại';
  var actorRole = (APP.user && (APP.user.roleName || APP.user.role)) || '';

  var rec = existingSub || {
    MaNop: 'SUB_' + maYeuCau + '_' + maTrai,
    MaYeuCau: maYeuCau,
    MaTrai: maTrai,
    TenTrai: campObj.TenTrai || maTrai,
    NhanXetBTC: ''
  };
  rec.GhiChu = note;
  if (PENDING_REPORT_SUBMIT_UPLOAD) {
    rec.TenFile = PENDING_REPORT_SUBMIT_UPLOAD.name;
    rec.LinkFile = PENDING_REPORT_SUBMIT_UPLOAD.dataUrl;
    rec.LoaiFile = PENDING_REPORT_SUBMIT_UPLOAD.mimeType;
    rec.DungLuongKB = PENDING_REPORT_SUBMIT_UPLOAD.sizeKB;
  } else if (extLink) {
    rec.TenFile = rec.TenFile || 'Liên kết tài liệu báo cáo';
    rec.LinkFile = extLink;
  }
  rec.TrangThaiNop = statusLabel;
  rec.NguoiNop = actorName;
  rec.VaiTroNguoiNop = actorRole;
  rec.ThoiGianNop = now;

  if (!existingSub) DB.reportSubmissions.unshift(rec);
  PENDING_REPORT_SUBMIT_UPLOAD = null;
  persistDb();
  closeModal();
  renderCurrentAndGlobal();
  showToast('✓ Đã nộp báo cáo của ' + maTrai + ' thành công!');
}
window.confirmSubmitCampReport = confirmSubmitCampReport;

// --- MODAL DUYỆT & NHẬN XÉT BÁO CÁO (CHỈ ADMIN & THƯỜNG TRỰC BTC) ---
function openReviewCampReportModal(maYeuCau, maTrai) {
  if (!canManageReportRequests()) return;
  var req = (DB.reportRequests || []).find(function (r) { return r.MaYeuCau === maYeuCau; });
  var sub = findCampSubmissionForRequest(maYeuCau, maTrai);
  if (!req || !sub) return;

  var statuses = ['Đã duyệt', 'Đã nộp', 'Nộp trễ', 'Cần bổ sung'];
  var statusOpts = statuses.map(function (st) {
    return '<option value="' + esc(st) + '" ' + (sub.TrangThaiNop === st ? 'selected' : '') + '>' + esc(st) + '</option>';
  }).join('');

  var bodyHtml =
    '<div class="space-y-3 text-xs">' +
      '<div class="rounded-xl bg-stone-50 border border-stone-200 p-3 space-y-1">' +
        '<div class="font-extrabold text-slate-900">' + esc(req.TieuDe) + '</div>' +
        '<div>Tiểu trại: <b class="text-red-700">' + esc(sub.MaTrai + ' – ' + (sub.TenTrai || sub.MaTrai)) + '</b> • Người nộp: <b>' + esc(sub.NguoiNop || '—') + '</b> (' + esc(sub.ThoiGianNop || '') + ')</div>' +
        (sub.GhiChu ? ('<div class="pt-1 text-slate-700 whitespace-pre-line"><b>Ghi chú của trại:</b> ' + esc(sub.GhiChu) + '</div>') : '') +
        (sub.LinkFile ? ('<div class="pt-1"><a href="' + esc(sub.LinkFile) + '" target="_blank" rel="noopener noreferrer" class="font-extrabold text-blue-700 underline">📎 Mở tệp báo cáo đã nộp (' + esc(sub.TenFile || 'Tệp đính kèm') + ') ↗</a></div>') : '') +
      '</div>' +
      '<div>' +
        '<label class="block font-extrabold text-slate-800 mb-1">Trạng thái thẩm định báo cáo</label>' +
        '<select id="selRepReviewStatus" class="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white font-extrabold text-slate-900">' + statusOpts + '</select>' +
      '</div>' +
      '<div>' +
        '<label class="block font-extrabold text-slate-800 mb-1">Nhận xét / Phản hồi của Ban Tổ chức gửi Tiểu trại</label>' +
        '<textarea id="inpRepReviewComment" rows="3" placeholder="VD: Hồ sơ đầy đủ, thống nhất phương án; hoặc đề nghị bổ sung sơ đồ bố trí bình chữa cháy..." class="w-full px-3.5 py-2 rounded-xl border border-stone-300 focus:border-red-600 focus:outline-none">' + esc(sub.NhanXetBTC || '') + '</textarea>' +
      '</div>' +
    '</div>';

  var footerHtml =
    '<button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-slate-800 text-xs font-bold">Đóng</button>' +
    '<button type="button" id="btnSaveRepReview" onclick="saveReviewCampReportModal(\'' + esc(maYeuCau) + '\', \'' + esc(maTrai) + '\')" class="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold shadow">✔ Lưu kết quả duyệt</button>';

  openModal('Duyệt & Nhận xét Báo cáo – ' + maTrai, bodyHtml, footerHtml, 'max-w-lg');
}
window.openReviewCampReportModal = openReviewCampReportModal;

function saveReviewCampReportModal(maYeuCau, maTrai) {
  if (!canManageReportRequests()) return;
  var nextSt = String((document.getElementById('selRepReviewStatus') || {}).value || 'Đã duyệt').trim();
  var comment = String((document.getElementById('inpRepReviewComment') || {}).value || '').trim();

  if (isGasRuntime()) {
    var btn = document.getElementById('btnSaveRepReview');
    if (btn) { btn.disabled = true; btn.innerText = 'Đang lưu...'; }
    callGasWithRetry('reviewCampReportGas', [JSON.stringify({
      MaYeuCau: maYeuCau,
      MaTrai: maTrai,
      TrangThaiNop: nextSt,
      NhanXetBTC: comment,
      _userCtx: buildClientUserContext()
    })], function (res) {
      if (btn) btn.disabled = false;
      if (!res || !res.success) {
        if (btn) btn.innerText = '✔ Lưu kết quả duyệt';
        showToast((res && res.message) || 'Không lưu được nhận xét!', 'error');
        return;
      }
      if (res.db) applyLoadedGasDb({ db: res.db });
      closeModal();
      renderCurrentAndGlobal();
      showToast(res.message || '✓ Đã lưu nhận xét & trạng thái báo cáo!');
    }, function (err) {
      if (btn) { btn.disabled = false; btn.innerText = '✔ Lưu kết quả duyệt'; }
      showToast('Lỗi máy chủ: ' + (err && err.message ? err.message : err), 'error');
    }, 0);
    return;
  }

  var sub = findCampSubmissionForRequest(maYeuCau, maTrai);
  if (sub) {
    sub.TrangThaiNop = nextSt;
    sub.NhanXetBTC = comment;
    persistDb();
  }
  closeModal();
  renderCurrentAndGlobal();
  showToast('✓ Đã lưu nhận xét & trạng thái báo cáo!');
}
window.saveReviewCampReportModal = saveReviewCampReportModal;

// --- XUẤT EXCEL TỔNG HỢP TIẾN ĐỘ NỘP BÁO CÁO ---
function exportReportsSummaryExcel() {
  if (!canAccessReportsModule()) return;
  if (typeof XLSX === 'undefined') {
    showToast('Thư viện xuất Excel đang tải, vui lòng thử lại sau giây lát!', 'error');
    return;
  }
  var isManager = canManageReportRequests();
  var myCamps = getReportSubmittableCamps();
  var campMap = {};
  (DB.camps || []).forEach(function (c) { campMap[c.MaTrai] = c; });

  var reqs = (DB.reportRequests || []).filter(function (req) {
    return isManager || isReportRequestApplicableToCamps(req, myCamps);
  });
  if (!reqs.length) {
    showToast('Chưa có dữ liệu yêu cầu nộp báo cáo để xuất Excel!', 'info');
    return;
  }

  var summaryRows = reqs.map(function (req, idx) {
    var targets = parseReportTargetCamps(req.PhamViTrai);
    var checkCamps = isManager ? targets : targets.filter(function (c) { return myCamps.indexOf(c) !== -1; });
    var doneCnt = 0;
    checkCamps.forEach(function (mc) {
      if (findCampSubmissionForRequest(req.MaYeuCau, mc)) doneCnt++;
    });
    return {
      'STT': idx + 1,
      'Mã yêu cầu': req.MaYeuCau,
      'Tiêu đề yêu cầu báo cáo': req.TieuDe,
      'Hạn nộp': formatReportDeadlineDisplay(req.HanNop),
      'Trạng thái': req.TrangThai || 'Đang mở',
      'Phạm vi Tiểu trại': req.PhamViTrai || 'ALL',
      'Đã nộp': doneCnt,
      'Cần nộp': checkCamps.length,
      'Còn thiếu': Math.max(0, checkCamps.length - doneCnt),
      'Link biểu mẫu BTC': req.LinkFileMau || '',
      'Người tạo': req.NguoiTao || '',
      'Thời gian tạo': req.ThoiGianTao || ''
    };
  });

  var detailRows = [];
  var stt = 1;
  reqs.forEach(function (req) {
    var targets = parseReportTargetCamps(req.PhamViTrai);
    var checkCamps = isManager ? targets : targets.filter(function (c) { return myCamps.indexOf(c) !== -1; });
    checkCamps.forEach(function (mc) {
      var cObj = campMap[mc] || { TenTrai: mc };
      var sub = findCampSubmissionForRequest(req.MaYeuCau, mc);
      detailRows.push({
        'STT': stt++,
        'Mã yêu cầu': req.MaYeuCau,
        'Tiêu đề báo cáo': req.TieuDe,
        'Hạn nộp': formatReportDeadlineDisplay(req.HanNop),
        'Mã trại': mc,
        'Tên Tiểu trại': cObj.TenTrai || mc,
        'Trạng thái nộp': sub ? (sub.TrangThaiNop || 'Đã nộp') : 'Chưa nộp',
        'Ghi chú báo cáo': sub ? (sub.GhiChu || '') : '',
        'Tên tệp đính kèm': sub ? (sub.TenFile || '') : '',
        'Link tệp trên Google Drive': sub ? (sub.LinkFile || '') : '',
        'Dung lượng (KB)': sub ? (sub.DungLuongKB || '') : '',
        'Người nộp': sub ? (sub.NguoiNop || '') : '',
        'Vai trò người nộp': sub ? (sub.VaiTroNguoiNop || '') : '',
        'Thời gian nộp': sub ? (sub.ThoiGianNop || '') : '',
        'Nhận xét từ BTC': sub ? (sub.NhanXetBTC || '') : ''
      });
    });
  });

  var wb = XLSX.utils.book_new();
  var ws1 = XLSX.utils.json_to_sheet(summaryRows);
  var ws2 = XLSX.utils.json_to_sheet(detailRows);
  XLSX.utils.book_append_sheet(wb, ws1, 'TongHopDotBaoCao');
  XLSX.utils.book_append_sheet(wb, ws2, 'ChiTietBaiNop');
  XLSX.writeFile(wb, 'BaoCao_HoiTraiXuan2027_' + (isManager ? '15TieuTrai' : (myCamps.join('_') || 'TieuTrai')) + '.xlsx');
  showToast('✓ Đã xuất file Excel tổng hợp tình hình nộp báo cáo!');
}
window.exportReportsSummaryExcel = exportReportsSummaryExcel;


// =========================================================================
// V7.0: PHÂN QUYỀN & GIAO DIỆN DUYỆT ẢNH CHÂN DUNG LÀM THẺ TRẠI
// - Admin & Thường trực BTC: Duyệt toàn bộ 15 Tiểu trại (ALL)
// - Thành viên BTC, Trại trưởng, Trại phó: Duyệt đúng Tiểu trại mình phụ trách
// - Trại sinh & CTV: Không có quyền duyệt
// =========================================================================
var PORTRAIT_REVIEW_SELECTED_KEYS = {};
var PORTRAIT_REVIEW_BUSY = false;
var PORTRAIT_REVIEW_FILTER_INITIALIZED = false;
var PORTRAIT_REVIEW_SYNC_QUEUE = [];
var PORTRAIT_REVIEW_SYNC_INFLIGHT = false;
var PORTRAIT_REVIEW_LOCAL_SEQ = 0;
var PORTRAIT_REVIEW_KEY_SEQ_MAP = {};
var PORTRAIT_REVIEW_SYNC_BADGE_TIMER = 0;
var PORTRAIT_REVIEW_FAST_TOAST_TIMER = 0;

var PORTRAIT_REJECT_REASON_PRESETS = [
  'Ảnh bị mờ / vỡ nét, dung lượng thấp (< 300KB), vui lòng tải file ảnh gốc từ 300KB đến 15MB',
  'Ảnh chụp nghiêng / không nhìn thẳng chính diện',
  'Đeo khẩu trang / kính râm / vật che khuất khuôn mặt',
  'Ảnh bị ngược sáng hoặc khuôn mặt quá tối',
  'Ảnh tập thể nhiều người / khung hình quá xa mặt',
  'Ảnh dùng filter biến dạng hoặc sai tỷ lệ ảnh thẻ 3×4'
];

function normalizeClientPortraitApprovalStatus_(rawStatus, hasPhoto) {
  if (!hasPhoto) return '';
  var st = String(rawStatus || '').trim();
  if (st === 'Đã duyệt') return 'Đã duyệt';
  if (st === 'Yêu cầu tải lại') return 'Yêu cầu tải lại';
  return 'Chờ duyệt';
}

function canAccessPortraitApprovalModule(uObj) {
  var u = uObj || APP.user;
  if (!u || isCamperRoleUser(u)) return false;
  return ['admin', 'thuong_truc_btc', 'thanh_vien_btc', 'trai_truong', 'trai_pho'].indexOf(u.role) !== -1;
}
window.canAccessPortraitApprovalModule = canAccessPortraitApprovalModule;

function isGlobalPortraitApprover(uObj) {
  var u = uObj || APP.user;
  if (!u || isCamperRoleUser(u)) return false;
  return u.role === 'admin' || u.role === 'thuong_truc_btc';
}

function getApprovableCampsForPortrait(uObj) {
  var u = uObj || APP.user;
  if (!canAccessPortraitApprovalModule(u)) return [];
  var allCodes = (DB && Array.isArray(DB.camps) ? DB.camps : []).map(function (c) { return c.MaTrai; });
  if (isGlobalPortraitApprover(u)) {
    return allCodes;
  }
  var allowed = getAllowedCampsForUser(u);
  if (Array.isArray(allowed)) return allowed.slice();
  return [];
}

function canUserApproveCamperPortrait(maTrai, uObj) {
  var u = uObj || APP.user;
  if (!maTrai || !canAccessPortraitApprovalModule(u)) return false;
  if (isGlobalPortraitApprover(u)) return true;
  var code = normalizeCampCodeClient(maTrai) || String(maTrai || '').trim();
  return getApprovableCampsForPortrait(u).indexOf(code) !== -1;
}
window.canUserApproveCamperPortrait = canUserApproveCamperPortrait;

function getPortraitApprovalInfo_(recOrReg, dbRef) {
  var targetDb = dbRef || DB;
  if (!recOrReg) {
    return { hasPhoto: false, status: '', reviewer: '', time: '', note: '', mailStatus: '', mailTime: '' };
  }
  var sr = getShirtRegRecordForCamper(recOrReg, targetDb);
  var pUrl = getCamperPortraitUrl(sr || recOrReg, targetDb);
  var hasPhoto = !!pUrl;
  var rawSt = (sr && sr.TrangThaiDuyetAnh) || recOrReg.TrangThaiDuyetAnh || '';
  return {
    hasPhoto: hasPhoto,
    status: normalizeClientPortraitApprovalStatus_(rawSt, hasPhoto),
    reviewer: hasPhoto ? String((sr && sr.NguoiDuyetAnh) || recOrReg.NguoiDuyetAnh || '').trim() : '',
    time: hasPhoto ? String((sr && sr.ThoiGianDuyetAnh) || recOrReg.ThoiGianDuyetAnh || '').trim() : '',
    note: hasPhoto ? String((sr && sr.GhiChuDuyetAnh) || recOrReg.GhiChuDuyetAnh || '').trim() : '',
    mailStatus: hasPhoto ? String((sr && sr.TrangThaiMailDuyetAnh) || recOrReg.TrangThaiMailDuyetAnh || '').trim() : '',
    mailTime: hasPhoto ? String((sr && sr.ThoiGianMailDuyetAnh) || recOrReg.ThoiGianMailDuyetAnh || '').trim() : ''
  };
}

function updatePortraitReviewNavBadge_() {
  var badge = document.getElementById('navBadgePortraitReview');
  if (!badge) return;
  if (!canAccessPortraitApprovalModule() || !DB || !Array.isArray(DB.regs)) {
    badge.innerText = '0';
    return;
  }
  var mySet = {};
  getApprovableCampsForPortrait().forEach(function (mc) { mySet[mc] = true; });
  var pendingCnt = 0;
  var hasPhotoCnt = 0;
  DB.regs.forEach(function (r) {
    if (!mySet[r.MaTrai]) return;
    var info = getPortraitApprovalInfo_(r, DB);
    if (info.hasPhoto) {
      hasPhotoCnt++;
      if (info.status === 'Chờ duyệt') pendingCnt++;
    }
  });
  if (pendingCnt > 0) {
    badge.innerText = pendingCnt + ' chờ';
    badge.className = 'text-[10px] px-1.5 py-0.5 rounded-full bg-amber-100 text-red-800 font-extrabold shrink-0';
  } else if (hasPhotoCnt > 0) {
    badge.innerText = '✓ Đã duyệt';
    badge.className = 'text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold shrink-0';
  } else {
    badge.innerText = '0';
    badge.className = 'text-[10px] px-1.5 py-0.5 rounded-full bg-stone-100 text-stone-600 font-bold shrink-0';
  }
}

function setPortraitReviewQuickFilter(statusVal) {
  var sel = document.getElementById('fltPrStatus');
  if (sel) sel.value = statusVal;
  APP.expandFullTable.portraitreview = false;
  PORTRAIT_REVIEW_SELECTED_KEYS = {};
  renderPortraitReviewModule();
}
window.setPortraitReviewQuickFilter = setPortraitReviewQuickFilter;

function onChangePortraitReviewFilter() {
  APP.expandFullTable.portraitreview = false;
  PORTRAIT_REVIEW_SELECTED_KEYS = {};
  renderPortraitReviewModule();
}
window.onChangePortraitReviewFilter = onChangePortraitReviewFilter;

function getFilteredPortraitReviewCampers_() {
  var approvableCodes = getApprovableCampsForPortrait();
  var allowedSet = {};
  approvableCodes.forEach(function (mc) { allowedSet[mc] = true; });

  var selCampEl = document.getElementById('fltPrCamp');
  var campVal = selCampEl ? selCampEl.value : '';
  if (campVal === '__NONE__') return [];

  var stEl = document.getElementById('fltPrStatus');
  var stVal = stEl ? stEl.value : 'pending';
  var qEl = document.getElementById('fltPrQuery');
  var q = String(qEl ? qEl.value : '').trim().toLowerCase();

  return (DB.regs || []).filter(function (r) {
    if (!allowedSet[r.MaTrai]) return false;
    if (campVal && campVal !== 'ALL' && r.MaTrai !== campVal) return false;
    var info = getPortraitApprovalInfo_(r, DB);
    var szInf = getCamperPortraitSizeInfo_(r, DB);
    if (stVal === 'pending' && !(info.hasPhoto && info.status === 'Chờ duyệt')) return false;
    if (stVal === 'all_photo' && !info.hasPhoto) return false;
    if (stVal === 'approved' && !(info.hasPhoto && info.status === 'Đã duyệt')) return false;
    if (stVal === 'rejected' && !(info.hasPhoto && info.status === 'Yêu cầu tải lại')) return false;
    if (stVal === 'under_300kb' && !(info.hasPhoto && szInf.isUnderMin)) return false;
    if (stVal === 'unsent_mail') {
      var reviewed = info.hasPhoto && (info.status === 'Đã duyệt' || info.status === 'Yêu cầu tải lại');
      var sentOk = (info.status === 'Đã duyệt' && info.mailStatus === 'Đã gửi mail Duyệt') ||
                   (info.status === 'Yêu cầu tải lại' && info.mailStatus === 'Đã gửi mail Từ chối');
      if (!reviewed || sentOk) return false;
    }
    if (stVal === 'missing_photo' && info.hasPhoto) return false;
    if (q) {
      var hay = (r.MSSV + ' ' + normMssvClient(r.MSSV) + ' ' + r.HoTen + ' ' + (r.PhongO || '') + ' ' + (r.SDT || '') + ' ' + (r.Email || '') + ' ' + r.MaTrai).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });
}

function renderPortraitReviewModule() {
  if (!canAccessPortraitApprovalModule()) return;
  syncClientShirtRegsToMainRegs(DB);
  updatePortraitReviewNavBadge_();

  var u = APP.user || {};
  var isGlobal = isGlobalPortraitApprover(u);
  var approvableCodes = getApprovableCampsForPortrait(u);
  var allowedSet = {};
  approvableCodes.forEach(function (mc) { allowedSet[mc] = true; });

  var campMap = {};
  (DB.camps || []).forEach(function (c) { campMap[c.MaTrai] = c; });
  var approvableCampsObjs = (DB.camps || []).filter(function (c) { return !!allowedSet[c.MaTrai]; });

  var subEl = document.getElementById('portraitReviewRoleSubtitle');
  var scopeBanner = document.getElementById('portraitReviewScopeBanner');
  var roleNameVN = (ROLES && ROLES[u.role]) ? ROLES[u.role].name : (u.roleName || u.role || '');

  if (isGlobal) {
    if (subEl) subEl.innerText = 'Tài khoản ' + roleNameVN + ' có toàn quyền kiểm tra, phê duyệt và gửi mail thông báo kết quả ảnh thẻ cho toàn bộ 15 Tiểu trại (TT01 – TT15).';
    if (scopeBanner) {
      scopeBanner.innerHTML =
        '<span>🛡️ <b>Phạm vi quyền duyệt &amp; gửi mail:</b> <b class="text-red-800">Toàn bộ 15 Tiểu trại (Admin &amp; Thường trực BTC)</b> — Duyệt từng ảnh, duyệt hàng loạt và gửi mail Đã duyệt / Từ chối.</span>' +
        '<span class="text-[11px] font-bold text-emerald-800">✓ Chuẩn file ảnh gốc: 300KB – 15MB (giữ nguyên 100% độ phân giải trên Drive)</span>';
    }
  } else {
    var campLabels = approvableCampsObjs.map(function (c) { return c.MaTrai + ' (' + c.TenTrai + ')'; }).join(', ');
    if (subEl) subEl.innerText = 'Tài khoản ' + roleNameVN + ' được phân quyền duyệt ảnh chân dung làm Thẻ trại cho Tiểu trại mình phụ trách.';
    if (scopeBanner) {
      scopeBanner.innerHTML = approvableCampsObjs.length
        ? ('<span>⛺ <b>Phạm vi Tiểu trại được duyệt của ' + esc(u.fullName || u.username) + ' (' + esc(roleNameVN) + '):</b> <b class="text-red-800">' + esc(campLabels) + '</b></span>' +
           '<span class="text-[11px] font-semibold text-stone-600">Chỉ hiển thị và duyệt Trại sinh thuộc Tiểu trại bạn phụ trách</span>')
        : '<span class="text-rose-800 font-bold">⚠️ Tài khoản của bạn chưa được gán mã Tiểu trại phụ trách trên bảng Users / TieuTrai. Vui lòng liên hệ Admin!</span>';
    }
  }

  // Populate camp dropdown strictly within approval scope
  var selCamp = document.getElementById('fltPrCamp');
  if (selCamp) {
    var prevCamp = selCamp.value;
    if (isGlobal) {
      selCamp.innerHTML = '<option value="ALL">Tất cả 15 Tiểu trại</option>' + approvableCampsObjs.map(function (c) {
        return '<option value="' + esc(c.MaTrai) + '"' + (c.MaTrai === prevCamp ? ' selected' : '') + '>' + esc(c.MaTrai) + ' – ' + esc(c.TenTrai) + '</option>';
      }).join('');
      if (prevCamp && (prevCamp === 'ALL' || allowedSet[prevCamp])) selCamp.value = prevCamp;
      else selCamp.value = 'ALL';
    } else if (approvableCampsObjs.length === 0) {
      selCamp.innerHTML = '<option value="__NONE__">Chưa gán Tiểu trại phụ trách</option>';
      selCamp.value = '__NONE__';
    } else if (approvableCampsObjs.length === 1) {
      var onlyC = approvableCampsObjs[0];
      selCamp.innerHTML = '<option value="' + esc(onlyC.MaTrai) + '">' + esc(onlyC.MaTrai) + ' – ' + esc(onlyC.TenTrai) + ' (Trại phụ trách)</option>';
      selCamp.value = onlyC.MaTrai;
    } else {
      selCamp.innerHTML = '<option value="ALL">Các Tiểu trại phụ trách (' + approvableCampsObjs.length + ')</option>' + approvableCampsObjs.map(function (c) {
        return '<option value="' + esc(c.MaTrai) + '"' + (c.MaTrai === prevCamp ? ' selected' : '') + '>' + esc(c.MaTrai) + ' – ' + esc(c.TenTrai) + '</option>';
      }).join('');
      if (prevCamp && (prevCamp === 'ALL' || allowedSet[prevCamp])) selCamp.value = prevCamp;
      else selCamp.value = 'ALL';
    }
  }

  // Compute KPIs within approval scope (and selected camp if filtered to 1 camp)
  var activeCampFilter = selCamp ? selCamp.value : 'ALL';
  var kpiBaseRegs = (DB.regs || []).filter(function (r) {
    if (!allowedSet[r.MaTrai]) return false;
    if (activeCampFilter && activeCampFilter !== 'ALL' && activeCampFilter !== '__NONE__' && r.MaTrai !== activeCampFilter) return false;
    return true;
  });

  var totalCampers = kpiBaseRegs.length;
  var hasPhotoCnt = 0;
  var pendingCnt = 0;
  var approvedCnt = 0;
  var rejectedCnt = 0;
  kpiBaseRegs.forEach(function (r) {
    var inf = getPortraitApprovalInfo_(r, DB);
    if (inf.hasPhoto) {
      hasPhotoCnt++;
      if (inf.status === 'Đã duyệt') approvedCnt++;
      else if (inf.status === 'Yêu cầu tải lại') rejectedCnt++;
      else pendingCnt++;
    }
  });
  var missingPhotoCnt = Math.max(0, totalCampers - hasPhotoCnt);

  // On initial visit, if there are 0 pending photos but there ARE uploaded photos, auto-switch to 'all_photo' so user sees cards immediately
  var selSt = document.getElementById('fltPrStatus');
  if (!PORTRAIT_REVIEW_FILTER_INITIALIZED && selSt) {
    PORTRAIT_REVIEW_FILTER_INITIALIZED = true;
    if (pendingCnt === 0 && hasPhotoCnt > 0) {
      selSt.value = 'all_photo';
    }
  }

  refreshPortraitReviewKpiAndToolbarCounts_();

  var filtered = getFilteredPortraitReviewCampers_();
  var pageLimit = APP.expandFullTable.portraitreview ? filtered.length : 48;
  var visibleList = filtered.slice(0, pageLimit);

  var grid = document.getElementById('portraitReviewCardsGrid');
  var moreWrap = document.getElementById('portraitReviewLoadMoreWrap');
  if (!grid) return;

  if (!visibleList.length) {
    grid.innerHTML = buildPortraitReviewEmptyStateHtml_();
    if (moreWrap) moreWrap.classList.add('hidden');
    return;
  }

  grid.innerHTML = visibleList.map(function (r) {
    return buildSinglePortraitReviewCardHtml_(r, campMap);
  }).join('');

  updatePortraitReviewLoadMoreUi_(filtered.length, visibleList.length);
  updatePortraitReviewSelectionUiOnly_();
}
window.renderPortraitReviewModule = renderPortraitReviewModule;

function buildPortraitReviewEmptyStateHtml_() {
  return '<div class="col-span-full py-10 px-4 text-center rounded-2xl bg-stone-50 border border-dashed border-stone-300 space-y-2">' +
    '<div class="text-sm font-extrabold text-slate-700">Không có hồ sơ ảnh thẻ nào trong bộ lọc hiện tại</div>' +
    '<div class="text-xs text-stone-500">Bạn có thể đổi bộ lọc trạng thái sang <b>"Tất cả đã tải ảnh lên"</b> hoặc <b>"Toàn bộ Trại sinh phạm vi duyệt"</b> để kiểm tra.</div>' +
  '</div>';
}

function updatePortraitReviewLoadMoreUi_(totalFilteredCount, currentVisibleCount) {
  var moreWrap = document.getElementById('portraitReviewLoadMoreWrap');
  if (!moreWrap) return;
  if (totalFilteredCount > currentVisibleCount) {
    moreWrap.classList.remove('hidden');
    moreWrap.innerHTML =
      '<button type="button" onclick="APP.expandFullTable.portraitreview=true; renderPortraitReviewModule();" class="px-5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-red-800 border border-amber-300 font-extrabold text-xs shadow-2xs">' +
        '👇 Hiển thị đầy đủ tất cả ' + totalFilteredCount + ' hồ sơ ảnh thẻ (đang mở ' + currentVisibleCount + ' thẻ đầu để tải siêu nhanh)' +
      '</button>';
  } else {
    moreWrap.classList.add('hidden');
    moreWrap.innerHTML = '';
  }
}

function buildPortraitReviewCardParts_(r, campMapInput) {
  var campMap = campMapInput || {};
  if (!campMapInput && DB && Array.isArray(DB.camps)) {
    DB.camps.forEach(function (c) { campMap[c.MaTrai] = c; });
  }
  var sr = getShirtRegRecordForCamper(r, DB);
  var cObj = campMap[r.MaTrai] || {};
  var pInfo = getOriginalPortraitDriveUrls_(sr || r, DB);
  var pUrl = pInfo.rawUrl;
  var apInfo = getPortraitApprovalInfo_(sr || r, DB);
  var szInfo = getCamperPortraitSizeInfo_(sr || r, DB);
  var szVal = (sr && sr.SizeAo) || r.SizeAo || '';
  var rowKey = r.MSSV || r.Email;
  var isChecked = !!PORTRAIT_REVIEW_SELECTED_KEYS[rowKey];
  var camperNoteText = String((sr && sr.GhiChu) || '').trim();

  var cardStateCls = (!pUrl
    ? ''
    : (apInfo.status === 'Đã duyệt'
      ? 'is-approved'
      : (apInfo.status === 'Yêu cầu tải lại' ? 'is-rejected' : 'is-pending'))) +
    (isChecked ? ' is-selected' : '');

  var statusPill = !pUrl
    ? '<span class="px-2 py-0.5 rounded-full bg-stone-200 text-stone-700 text-[10.5px] font-extrabold">Chưa nộp ảnh</span>'
    : (apInfo.status === 'Đã duyệt'
      ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10.5px] font-extrabold">✓ Đã duyệt</span>'
      : (apInfo.status === 'Yêu cầu tải lại'
        ? '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-[10.5px] font-extrabold">✕ Yêu cầu tải lại</span>'
        : '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 text-[10.5px] font-extrabold">⏳ Chờ duyệt</span>'));

  var headerHtml =
    '<label class="inline-flex items-center gap-1.5 cursor-pointer select-none">' +
      (pUrl
        ? ('<input type="checkbox" data-pr-chk-key="' + esc(rowKey) + '" ' + (isChecked ? 'checked ' : '') + 'onchange="toggleSelectPortraitCard(\'' + esc(rowKey) + '\', this.checked)" class="w-4 h-4 accent-red-700 rounded">')
        : '') +
      '<span class="px-2 py-0.5 rounded text-white font-extrabold text-[10.5px]" style="background:' + esc(cObj.MaMauAo || '#b91c1c') + '">' + esc(r.MaTrai) + '</span>' +
      (szVal ? ('<span class="px-1.5 py-0.5 rounded bg-stone-100 text-slate-800 font-black text-[10.5px]">Size ' + esc(szVal) + '</span>') : '') +
    '</label>' +
    statusPill;

  var reviewMetaHtml = '';
  if (pUrl) {
    var metaBoxTone = apInfo.status === 'Yêu cầu tải lại'
      ? 'bg-rose-50 border border-rose-200 text-rose-900'
      : (apInfo.status === 'Đã duyệt'
        ? 'bg-emerald-50/80 border border-emerald-200 text-emerald-900'
        : (szInfo.isUnderMin
          ? 'bg-amber-50 border border-amber-300 text-amber-950'
          : 'bg-stone-50 border border-stone-200 text-slate-700'));
    var sizeNoteLine = szInfo.kb > 0
      ? ('<div><b>Ghi chú:</b> Dung lượng ảnh <b class="' + (szInfo.isUnderMin ? 'text-rose-700' : 'text-sky-800') + '">' + esc(szInfo.label) + '</b>' +
         (szInfo.isUnderMin ? ' <span class="text-rose-700 font-bold">(&lt; 300KB)</span>' : '') +
         (camperNoteText ? (' • ' + esc(camperNoteText)) : '') + '</div>')
      : (camperNoteText ? ('<div><b>Ghi chú:</b> ' + esc(camperNoteText) + '</div>') : '<div class="text-stone-500"><b>Ghi chú:</b> Đang đồng bộ dung lượng ảnh...</div>');

    reviewMetaHtml =
      '<div class="mt-1.5 p-2 rounded-xl text-[11px] space-y-0.5 ' + metaBoxTone + '">' +
        sizeNoteLine +
        (apInfo.note ? ('<div class="font-bold">' + (apInfo.status === 'Yêu cầu tải lại' ? 'Lý do từ chối: ' : 'Nhận xét duyệt: ') + esc(apInfo.note) + '</div>') : '') +
        (apInfo.reviewer ? ('<div class="text-[10.5px] opacity-85">Duyệt bởi: <b>' + esc(apInfo.reviewer) + '</b>' + (apInfo.time ? (' • ' + esc(apInfo.time)) : '') + '</div>') : '') +
        (apInfo.mailStatus ? ('<div class="text-[10.5px] font-extrabold text-indigo-700 pt-0.5">📧 ' + esc(apInfo.mailStatus) + (apInfo.mailTime ? (' (' + esc(apInfo.mailTime) + ')') : '') + '</div>') : '') +
      '</div>';
  }

  var zoomSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';

  var actionFooterHtml = '';
  if (!pUrl) {
    actionFooterHtml =
      '<div class="pt-2 mt-auto border-t border-stone-100 flex items-center justify-between gap-1.5">' +
        '<span class="text-[11px] text-amber-800 font-semibold">Trại sinh chưa tải ảnh thẻ</span>' +
        (canSendShirtSizeMail()
          ? ('<button type="button" onclick="sendSingleCamperShirtMail(\'' + esc(rowKey) + '\', \'remind\')" class="px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-extrabold">⏰ Nhắc mail</button>')
          : '') +
      '</div>';
  } else {
    var showSendResultMailBtn = (apInfo.status === 'Đã duyệt' || apInfo.status === 'Yêu cầu tải lại');
    actionFooterHtml =
      '<div class="pt-2.5 mt-auto border-t border-stone-200/80 flex items-center gap-1.5 flex-wrap">' +
        (apInfo.status !== 'Đã duyệt'
          ? ('<button type="button" onclick="approveSingleCamperPortrait(\'' + esc(rowKey) + '\', false)" class="flex-1 py-2 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 shadow-2xs transition">' +
               '<span>✓ Duyệt đạt</span>' +
             '</button>')
          : ('<button type="button" onclick="resetSingleCamperPortraitPending(\'' + esc(rowKey) + '\', false)" class="flex-1 py-2 px-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-slate-800 text-[11px] font-bold inline-flex items-center justify-center gap-1 transition">' +
               '<span>↺ Chờ duyệt</span>' +
             '</button>')) +
        '<button type="button" onclick="openRejectPortraitModal(\'' + esc(rowKey) + '\')" class="py-2 px-2.5 rounded-xl ' + (apInfo.status === 'Yêu cầu tải lại' ? 'bg-rose-700 text-white' : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200') + ' text-xs font-extrabold inline-flex items-center justify-center gap-1 transition" title="Từ chối ảnh &amp; đề nghị Trại sinh cập nhật lại">' +
          '<span>✕ Từ chối</span>' +
        '</button>' +
        (showSendResultMailBtn
          ? ('<button type="button" onclick="sendSinglePortraitReviewMail(\'' + esc(rowKey) + '\', false)" class="py-2 px-2.5 rounded-xl ' + (apInfo.mailStatus ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200' : 'bg-indigo-600 hover:bg-indigo-700 text-white') + ' text-xs font-extrabold inline-flex items-center justify-center gap-1 transition" title="' + esc(apInfo.mailStatus ? (apInfo.mailStatus + ' — Bấm để gửi lại') : 'Gửi email thông báo kết quả duyệt/từ chối ảnh thẻ cho Trại sinh này') + '">' +
               '<span>📧</span>' +
             '</button>')
          : '') +
        '<button type="button" onclick="openCamperPortraitModal(\'' + esc(rowKey) + '\')" class="py-2 px-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-slate-700 text-xs font-bold" title="Phóng to ảnh độ phân giải cao &amp; tải file gốc">' +
          zoomSvg +
        '</button>' +
      '</div>';
  }

  var bodyHtml =
    '<div class="font-extrabold text-slate-900 text-sm leading-snug truncate" title="' + esc(r.HoTen) + '">' + esc(r.HoTen || '—') + '</div>' +
    '<div class="text-[11.5px] font-bold text-red-800 mt-0.5">' + esc(r.MSSV || '—') + ' <span class="text-stone-400 font-normal">•</span> <span class="text-stone-600 font-semibold">' + esc(r.GioiTinh || '') + (r.PhongO ? (' • Phòng ' + esc(r.PhongO)) : '') + '</span></div>' +
    '<div class="text-[10.5px] text-stone-500 mt-0.5">' +
      (pUrl
        ? ('Tải lên: <b>' + esc((sr && sr.ThoiGianTaiAnh) || r.ThoiGianTaiAnh || 'Đã lưu Drive') + '</b>')
        : ('SĐT: ' + esc(r.SDT || '—'))) +
    '</div>' +
    reviewMetaHtml +
    '<div class="mt-2.5"></div>' +
    actionFooterHtml;

  return {
    rowKey: rowKey,
    pUrl: pUrl,
    pInfo: pInfo,
    cardStateCls: cardStateCls,
    headerHtml: headerHtml,
    bodyHtml: bodyHtml
  };
}

function buildSinglePortraitReviewCardHtml_(r, campMapInput) {
  var parts = buildPortraitReviewCardParts_(r, campMapInput);
  var camOffSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="mb-1.5 opacity-60"><line x1="1" y1="1" x2="23" y2="23"/><path d="M21 21H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3m3-3h6l2 3h4a2 2 0 0 1 2 2v9.34m-7.72-2.06a4 4 0 1 1-5.56-5.56"/></svg>';
  return '<article data-pr-card-key="' + esc(parts.rowKey) + '" class="portrait-review-card ' + parts.cardStateCls + '">' +
    '<div data-pr-card-hdr="1" class="px-3 py-2 border-b border-stone-100 flex items-center justify-between gap-1.5 bg-white/90">' +
      parts.headerHtml +
    '</div>' +
    // V7.2: Dùng thumbnail =w400 sắc nét nhẹ hơn 15 lần để lưới 48–200 ảnh cuộn mượt tức thì; bấm vào ảnh sẽ mở =w1200 + link gốc
    '<div class="portrait-frame-3x4 cursor-pointer" onclick="openCamperPortraitModal(\'' + esc(parts.rowKey) + '\')">' +
      (parts.pUrl
        ? resolveDisplayPortraitImgHtml_(parts.pInfo.viewUrl || parts.pUrl, r.HoTen, 'w-full h-full object-cover', false)
        : ('<div class="flex flex-col items-center justify-center text-stone-400 p-4 text-center">' + camOffSvg + '<span class="text-xs font-bold">Chưa tải ảnh chân dung</span></div>')) +
    '</div>' +
    '<div data-pr-card-body="1" class="p-3 flex-1 flex flex-col text-xs">' +
      parts.bodyHtml +
    '</div>' +
  '</article>';
}

function refreshPortraitReviewKpiAndToolbarCounts_() {
  if (!canAccessPortraitApprovalModule() || !DB || !Array.isArray(DB.regs)) return;
  updatePortraitReviewNavBadge_();

  var approvableCodes = getApprovableCampsForPortrait();
  var allowedSet = {};
  approvableCodes.forEach(function (mc) { allowedSet[mc] = true; });

  var selCamp = document.getElementById('fltPrCamp');
  var activeCampFilter = selCamp ? selCamp.value : 'ALL';
  var kpiBaseRegs = (DB.regs || []).filter(function (r) {
    if (!allowedSet[r.MaTrai]) return false;
    if (activeCampFilter && activeCampFilter !== 'ALL' && activeCampFilter !== '__NONE__' && r.MaTrai !== activeCampFilter) return false;
    return true;
  });

  var totalCampers = kpiBaseRegs.length;
  var hasPhotoCnt = 0;
  var pendingCnt = 0;
  var approvedCnt = 0;
  var rejectedCnt = 0;
  var scopeUnder300Cnt = 0;

  kpiBaseRegs.forEach(function (r) {
    var inf = getPortraitApprovalInfo_(r, DB);
    if (inf.hasPhoto) {
      hasPhotoCnt++;
      if (inf.status === 'Đã duyệt') approvedCnt++;
      else if (inf.status === 'Yêu cầu tải lại') rejectedCnt++;
      else pendingCnt++;
      var szInf = getCamperPortraitSizeInfo_(r, DB);
      if (szInf.isUnderMin && inf.status !== 'Yêu cầu tải lại') scopeUnder300Cnt++;
    }
  });
  var missingPhotoCnt = Math.max(0, totalCampers - hasPhotoCnt);

  var setKpi = function (id, val) {
    var el = document.getElementById(id);
    if (el) el.innerText = String(val);
  };
  setKpi('kpiPrTotalCampers', totalCampers);
  setKpi('kpiPrHasPhoto', hasPhotoCnt);
  setKpi('kpiPrPending', pendingCnt);
  setKpi('kpiPrApproved', approvedCnt);
  setKpi('kpiPrRejected', rejectedCnt);
  var missLbl = document.getElementById('lblKpiPrMissingPhoto');
  if (missLbl) missLbl.innerText = 'Chưa nộp ảnh: ' + missingPhotoCnt + ' TS';

  var filtered = getFilteredPortraitReviewCampers_();
  var filteredPendingCount = 0;
  var filteredRejectableCount = 0;
  var filteredUnder300Count = 0;
  filtered.forEach(function (r) {
    var inf = getPortraitApprovalInfo_(r, DB);
    if (!inf.hasPhoto) return;
    if (inf.status === 'Chờ duyệt') filteredPendingCount++;
    if (inf.status !== 'Yêu cầu tải lại') filteredRejectableCount++;
    var szInf = getCamperPortraitSizeInfo_(r, DB);
    if (szInf.isUnderMin) filteredUnder300Count++;
  });

  var btnAllPend = document.getElementById('btnPrApproveAllPending');
  if (btnAllPend) {
    btnAllPend.disabled = filteredPendingCount === 0;
    btnAllPend.classList.toggle('opacity-45', filteredPendingCount === 0);
    btnAllPend.classList.toggle('cursor-not-allowed', filteredPendingCount === 0);
    btnAllPend.innerHTML = '<span>✨ Duyệt tất cả Chờ duyệt (' + filteredPendingCount + ')</span>';
  }

  var btnRejFlt = document.getElementById('btnPrRejectFilteredQuick');
  if (btnRejFlt) {
    var fltPhotoCnt = filtered.filter(function (r) { return getPortraitApprovalInfo_(r, DB).hasPhoto; }).length;
    btnRejFlt.disabled = fltPhotoCnt === 0;
    btnRejFlt.classList.toggle('opacity-45', fltPhotoCnt === 0);
    btnRejFlt.classList.toggle('cursor-not-allowed', fltPhotoCnt === 0);
    btnRejFlt.innerHTML = '<span>✕ Từ chối loạt lọc (' + fltPhotoCnt + ')</span>';
  }

  var lblUnder300 = document.getElementById('lblBtnPrSelectUnder300');
  var btnUnder300 = document.getElementById('btnPrSelectUnder300KB');
  var underCountDisplay = filteredUnder300Count > 0 ? filteredUnder300Count : scopeUnder300Cnt;
  if (lblUnder300) {
    lblUnder300.innerHTML = 'Chọn &lt; 300KB' + (underCountDisplay > 0 ? (' (' + underCountDisplay + ')') : '');
  }
  if (btnUnder300) {
    btnUnder300.classList.toggle('opacity-55', underCountDisplay === 0);
  }
}

function updatePortraitReviewSelectionUiOnly_() {
  var selectedKeys = Object.keys(PORTRAIT_REVIEW_SELECTED_KEYS).filter(function (k) {
    return !!PORTRAIT_REVIEW_SELECTED_KEYS[k];
  });
  var selCount = selectedKeys.length;

  var btnBatchApprove = document.getElementById('btnPrBatchApproveSelected');
  var lblBatchApprove = document.getElementById('lblBtnPrBatchApproveSelected');
  if (lblBatchApprove) lblBatchApprove.innerText = 'Duyệt đã chọn (' + selCount + ')';
  if (btnBatchApprove) btnBatchApprove.disabled = selCount === 0;

  var btnBatchReject = document.getElementById('btnPrBatchRejectSelected');
  var lblBatchReject = document.getElementById('lblBtnPrBatchRejectSelected');
  if (lblBatchReject) lblBatchReject.innerText = 'Từ chối đã chọn (' + selCount + ')';
  if (btnBatchReject) btnBatchReject.disabled = selCount === 0;

  var grid = document.getElementById('portraitReviewCardsGrid');
  var visibleCardEls = grid ? grid.querySelectorAll('article[data-pr-card-key]') : [];
  var visibleSelectableCount = 0;
  var visibleCheckedCount = 0;

  Array.prototype.forEach.call(visibleCardEls, function (cardEl) {
    var k = cardEl.getAttribute('data-pr-card-key') || '';
    var isSel = !!PORTRAIT_REVIEW_SELECTED_KEYS[k];
    cardEl.classList.toggle('is-selected', isSel);
    var chk = cardEl.querySelector('input[data-pr-chk-key]');
    if (chk) {
      visibleSelectableCount++;
      if (chk.checked !== isSel) chk.checked = isSel;
      if (isSel) visibleCheckedCount++;
    }
  });

  var chkAll = document.getElementById('chkPrSelectAllVisible');
  if (chkAll) {
    chkAll.checked = visibleSelectableCount > 0 && visibleCheckedCount === visibleSelectableCount;
  }

  var filtered = getFilteredPortraitReviewCampers_();
  var totalFilteredWithPhoto = filtered.filter(function (r) { return getPortraitApprovalInfo_(r, DB).hasPhoto; }).length;
  var sumLine = document.getElementById('portraitReviewSummaryLine');
  if (sumLine) {
    var shownCount = visibleCardEls.length;
    var actionLinks = [];
    if (totalFilteredWithPhoto > 0 && selCount < totalFilteredWithPhoto) {
      actionLinks.push('<button type="button" onclick="selectAllFilteredPortraits()" class="text-sky-700 font-extrabold hover:underline">☑ Chọn cả ' + totalFilteredWithPhoto + ' ảnh đang lọc</button>');
    }
    if (selCount > 0) {
      actionLinks.push('<button type="button" onclick="openBatchRejectPortraitsModal(\'selected\')" class="text-rose-700 font-extrabold hover:underline">✕ Từ chối ' + selCount + ' ảnh đã chọn</button>');
      actionLinks.push('<button type="button" onclick="clearPortraitReviewSelection()" class="text-stone-600 font-bold hover:underline">Bỏ chọn (' + selCount + ')</button>');
    }
    sumLine.innerHTML =
      '<span>Đang hiển thị <b>' + shownCount + '</b> / <b>' + filtered.length + '</b> hồ sơ khớp bộ lọc. Duyệt siêu tốc không chờ tải trang — bấm liên tiếp từng thẻ hoặc tích chọn để Duyệt / Từ chối đồng loạt.</span>' +
      (actionLinks.length ? ('<span class="inline-flex items-center gap-3 flex-wrap">' + actionLinks.join('') + '</span>') : '');
  }
}

// V7.2: Tích chọn 1 thẻ / cả trang / toàn bộ bộ lọc / ảnh < 300KB trong < 1ms mà KHÔNG vẽ lại lưới ảnh
function toggleSelectPortraitCard(key, checked) {
  if (!key) return;
  if (checked) PORTRAIT_REVIEW_SELECTED_KEYS[key] = true;
  else delete PORTRAIT_REVIEW_SELECTED_KEYS[key];
  updatePortraitReviewSelectionUiOnly_();
}
window.toggleSelectPortraitCard = toggleSelectPortraitCard;

function toggleSelectAllVisiblePortraits(checked) {
  var grid = document.getElementById('portraitReviewCardsGrid');
  if (grid) {
    var chks = grid.querySelectorAll('input[data-pr-chk-key]');
    Array.prototype.forEach.call(chks, function (chk) {
      var k = chk.getAttribute('data-pr-chk-key');
      if (!k) return;
      if (checked) PORTRAIT_REVIEW_SELECTED_KEYS[k] = true;
      else delete PORTRAIT_REVIEW_SELECTED_KEYS[k];
    });
  }
  updatePortraitReviewSelectionUiOnly_();
}
window.toggleSelectAllVisiblePortraits = toggleSelectAllVisiblePortraits;

function selectAllFilteredPortraits() {
  var filtered = getFilteredPortraitReviewCampers_();
  var count = 0;
  filtered.forEach(function (r) {
    if (!getPortraitApprovalInfo_(r, DB).hasPhoto) return;
    if (!canUserApproveCamperPortrait(r.MaTrai)) return;
    var k = r.MSSV || r.Email;
    if (k) {
      PORTRAIT_REVIEW_SELECTED_KEYS[k] = true;
      count++;
    }
  });
  updatePortraitReviewSelectionUiOnly_();
  if (count > 0) {
    showPortraitReviewFastToast_('☑ Đã chọn ' + count + ' ảnh khớp bộ lọc — bấm "Duyệt đã chọn" hoặc "Từ chối đã chọn"!', 'info');
  }
}
window.selectAllFilteredPortraits = selectAllFilteredPortraits;

function selectAllUnder300KBPortraits() {
  var filtered = getFilteredPortraitReviewCampers_();
  var matchedInFilter = filtered.filter(function (r) {
    var inf = getPortraitApprovalInfo_(r, DB);
    var szInf = getCamperPortraitSizeInfo_(r, DB);
    return inf.hasPhoto && szInf.isUnderMin && canUserApproveCamperPortrait(r.MaTrai);
  });

  if (!matchedInFilter.length) {
    // Nếu bộ lọc hiện tại không có ảnh < 300KB nhưng trong phạm vi trại có ảnh < 300KB -> chuyển nhanh sang bộ lọc under_300kb & chọn hết!
    var selSt = document.getElementById('fltPrStatus');
    if (selSt && selSt.value !== 'under_300kb') {
      var approvableCodes = getApprovableCampsForPortrait();
      var allowedSet = {};
      approvableCodes.forEach(function (mc) { allowedSet[mc] = true; });
      var selCamp = document.getElementById('fltPrCamp');
      var campVal = selCamp ? selCamp.value : 'ALL';
      var anyUnderInScope = (DB.regs || []).filter(function (r) {
        if (!allowedSet[r.MaTrai]) return false;
        if (campVal && campVal !== 'ALL' && campVal !== '__NONE__' && r.MaTrai !== campVal) return false;
        var inf = getPortraitApprovalInfo_(r, DB);
        var szInf = getCamperPortraitSizeInfo_(r, DB);
        return inf.hasPhoto && szInf.isUnderMin && inf.status !== 'Yêu cầu tải lại';
      });
      if (anyUnderInScope.length > 0) {
        selSt.value = 'under_300kb';
        APP.expandFullTable.portraitreview = false;
        PORTRAIT_REVIEW_SELECTED_KEYS = {};
        anyUnderInScope.forEach(function (r) {
          var k = r.MSSV || r.Email;
          if (k) PORTRAIT_REVIEW_SELECTED_KEYS[k] = true;
        });
        renderPortraitReviewModule();
        showPortraitReviewFastToast_('⚡ Đã lọc & tích chọn ' + anyUnderInScope.length + ' ảnh dung lượng < 300KB — bấm "✕ Từ chối đã chọn" để từ chối đồng loạt!', 'info');
        return;
      }
    }
    showPortraitReviewFastToast_('✓ Không có ảnh nào dưới 300KB chưa xử lý trong phạm vi đang chọn!', 'info');
    return;
  }

  PORTRAIT_REVIEW_SELECTED_KEYS = {};
  matchedInFilter.forEach(function (r) {
    var k = r.MSSV || r.Email;
    if (k) PORTRAIT_REVIEW_SELECTED_KEYS[k] = true;
  });
  updatePortraitReviewSelectionUiOnly_();
  showPortraitReviewFastToast_('⚡ Đã tích chọn ' + matchedInFilter.length + ' ảnh < 300KB — bấm "✕ Từ chối đã chọn (' + matchedInFilter.length + ')" để xử lý ngay!', 'info');
}
window.selectAllUnder300KBPortraits = selectAllUnder300KBPortraits;

function clearPortraitReviewSelection() {
  PORTRAIT_REVIEW_SELECTED_KEYS = {};
  updatePortraitReviewSelectionUiOnly_();
}
window.clearPortraitReviewSelection = clearPortraitReviewSelection;

// V7.2: Vá trực tiếp đúng các thẻ vừa thay đổi trên DOM, bảo toàn 100% các ảnh khác trên màn hình không chớp nháy
function applyFastPortraitReviewDomPatch_(targetKeys) {
  refreshPortraitReviewKpiAndToolbarCounts_();
  if (APP.activeTab === 'shirtreg' && typeof renderShirtRegModule === 'function') {
    renderShirtRegModule();
  }
  var grid = document.getElementById('portraitReviewCardsGrid');
  if (!grid || APP.activeTab !== 'portraitreview') {
    updatePortraitReviewSelectionUiOnly_();
    return;
  }

  var campMap = {};
  (DB.camps || []).forEach(function (c) { campMap[c.MaTrai] = c; });

  var filtered = getFilteredPortraitReviewCampers_();
  var filteredKeyMap = {};
  filtered.forEach(function (r) {
    var k = r.MSSV || r.Email;
    if (k) filteredKeyMap[String(k).toLowerCase()] = r;
    var nk = normMssvClient(r.MSSV).toLowerCase();
    if (nk) filteredKeyMap[nk] = r;
  });

  var targetNormMap = {};
  (targetKeys || []).forEach(function (k) {
    var s = String(k || '').trim().toLowerCase();
    if (s) targetNormMap[s] = true;
    var nk = normMssvClient(k).toLowerCase();
    if (nk) targetNormMap[nk] = true;
  });

  var cardEls = grid.querySelectorAll('article[data-pr-card-key]');
  var removedAny = false;

  Array.prototype.forEach.call(cardEls, function (cardEl) {
    var rowKey = cardEl.getAttribute('data-pr-card-key') || '';
    var rowKeyLow = rowKey.toLowerCase();
    var nkLow = normMssvClient(rowKey).toLowerCase();
    if (!(targetNormMap[rowKeyLow] || (nkLow && targetNormMap[nkLow]))) return;

    var stillMatchedReg = filteredKeyMap[rowKeyLow] || (nkLow && filteredKeyMap[nkLow]) || null;
    if (!stillMatchedReg) {
      removedAny = true;
      cardEl.classList.add('is-removing');
      setTimeout(function () {
        if (cardEl.parentNode) cardEl.parentNode.removeChild(cardEl);
        topUpPortraitReviewGridIfNeeded_(campMap);
        updatePortraitReviewSelectionUiOnly_();
      }, 130);
    } else {
      // Thẻ vẫn nằm trong bộ lọc hiện tại -> chỉ cập nhật header, class & body, GIỮ NGUYÊN thẻ <img> không tải lại!
      var parts = buildPortraitReviewCardParts_(stillMatchedReg, campMap);
      cardEl.className = 'portrait-review-card ' + parts.cardStateCls;
      var hdrEl = cardEl.querySelector('[data-pr-card-hdr]');
      var bodyEl = cardEl.querySelector('[data-pr-card-body]');
      if (hdrEl) hdrEl.innerHTML = parts.headerHtml;
      if (bodyEl) bodyEl.innerHTML = parts.bodyHtml;
    }
  });

  if (!removedAny) {
    updatePortraitReviewLoadMoreUi_(filtered.length, grid.querySelectorAll('article[data-pr-card-key]').length);
    updatePortraitReviewSelectionUiOnly_();
  }
}

function topUpPortraitReviewGridIfNeeded_(campMap) {
  var grid = document.getElementById('portraitReviewCardsGrid');
  if (!grid) return;
  var filtered = getFilteredPortraitReviewCampers_();
  var existingCards = grid.querySelectorAll('article[data-pr-card-key]');
  if (filtered.length === 0) {
    grid.innerHTML = buildPortraitReviewEmptyStateHtml_();
    updatePortraitReviewLoadMoreUi_(0, 0);
    return;
  }
  var existingSet = {};
  Array.prototype.forEach.call(existingCards, function (el) {
    var k = el.getAttribute('data-pr-card-key');
    if (k) existingSet[k] = true;
  });
  var pageLimit = APP.expandFullTable.portraitreview ? filtered.length : 48;
  // Khi số thẻ trên màn hình vơi xuống dưới 16 thẻ mà vẫn còn hồ sơ chờ phía sau -> nạp nối tiếp mượt mà không xóa các thẻ đang xem
  if (existingCards.length < Math.min(16, filtered.length)) {
    var toAppendHtml = [];
    for (var i = 0; i < filtered.length && (existingCards.length + toAppendHtml.length) < pageLimit; i++) {
      var r = filtered[i];
      var rk = r.MSSV || r.Email;
      if (!existingSet[rk]) {
        existingSet[rk] = true;
        toAppendHtml.push(buildSinglePortraitReviewCardHtml_(r, campMap));
      }
    }
    if (toAppendHtml.length > 0) {
      grid.insertAdjacentHTML('beforeend', toAppendHtml.join(''));
    }
  }
  updatePortraitReviewLoadMoreUi_(filtered.length, grid.querySelectorAll('article[data-pr-card-key]').length);
}

function setPortraitFastSyncIndicator_(state, text) {
  var el = document.getElementById('lblPrFastSyncState');
  if (!el) return;
  if (PORTRAIT_REVIEW_SYNC_BADGE_TIMER) {
    clearTimeout(PORTRAIT_REVIEW_SYNC_BADGE_TIMER);
    PORTRAIT_REVIEW_SYNC_BADGE_TIMER = 0;
  }
  if (state === 'idle') {
    el.classList.add('hidden');
    return;
  }
  el.classList.remove('hidden');
  if (state === 'syncing') {
    el.className = 'px-2.5 py-1 rounded-full text-[11px] font-extrabold border bg-amber-50 text-amber-900 border-amber-300 animate-pulse';
    el.innerText = text || '⏳ Đang lưu ngầm...';
  } else if (state === 'saved') {
    el.className = 'px-2.5 py-1 rounded-full text-[11px] font-extrabold border bg-emerald-50 text-emerald-800 border-emerald-300';
    el.innerText = text || '✓ Đã lưu đồng bộ';
    PORTRAIT_REVIEW_SYNC_BADGE_TIMER = setTimeout(function () {
      el.classList.add('hidden');
    }, 2400);
  } else if (state === 'error') {
    el.className = 'px-2.5 py-1 rounded-full text-[11px] font-extrabold border bg-rose-50 text-rose-800 border-rose-300';
    el.innerText = text || '⚠ Lỗi lưu mạng';
  }
}

function showPortraitReviewFastToast_(msg, type) {
  var host = document.getElementById('toastHost');
  if (!host) return;
  var tone = type === 'error'
    ? 'bg-red-800 text-white border-red-600'
    : (type === 'info' ? 'bg-slate-800 text-white border-slate-600' : 'bg-emerald-700 text-white border-emerald-500');
  var existing = host.querySelector('[data-pr-fast-toast="1"]');
  if (!existing) {
    existing = document.createElement('div');
    existing.setAttribute('data-pr-fast-toast', '1');
    host.appendChild(existing);
  }
  existing.className = tone + ' border px-4 py-2.5 rounded-2xl shadow-xl text-xs font-semibold flex items-start justify-between gap-3 transition-all duration-150';
  existing.innerHTML = '<span class="leading-relaxed">' + esc(msg) + '</span><button type="button" class="opacity-80 hover:opacity-100 font-bold">✕</button>';
  var closeBtn = existing.querySelector('button');
  if (closeBtn) {
    closeBtn.onclick = function () {
      if (existing.parentNode) existing.parentNode.removeChild(existing);
    };
  }
  if (PORTRAIT_REVIEW_FAST_TOAST_TIMER) clearTimeout(PORTRAIT_REVIEW_FAST_TOAST_TIMER);
  PORTRAIT_REVIEW_FAST_TOAST_TIMER = setTimeout(function () {
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
  }, 2600);
}

function applyLocalPortraitReviewOptimistic_(targetKeys, decision, noteStr, optEmailOverrides) {
  if (!DB || !Array.isArray(DB.regs)) return;
  var u = APP.user || {};
  var roleLbl = (ROLES && ROLES[u.role]) ? ROLES[u.role].name : (u.role || 'BTC');
  var approver = decision === 'Chờ duyệt' ? '' : ((u.fullName || u.username || 'BTC') + ' (' + roleLbl + ')');
  var t = decision === 'Chờ duyệt' ? '' : nowVNStr();
  var cleanNote = decision === 'Chờ duyệt' ? '' : String(noteStr || '').trim();
  var overrides = optEmailOverrides || {};

  PORTRAIT_REVIEW_LOCAL_SEQ++;
  var currentSeq = PORTRAIT_REVIEW_LOCAL_SEQ;

  var keySet = {};
  targetKeys.forEach(function (k) {
    var s = String(k || '').trim().toLowerCase();
    if (s) {
      keySet[s] = true;
      PORTRAIT_REVIEW_KEY_SEQ_MAP[s] = currentSeq;
    }
    var nm = normMssvClient(k).toLowerCase();
    if (nm) {
      keySet[nm] = true;
      PORTRAIT_REVIEW_KEY_SEQ_MAP[nm] = currentSeq;
    }
  });

  DB.regs.forEach(function (r) {
    var mk = normMssvClient(r.MSSV).toLowerCase();
    var rawLow = String(r.MSSV || '').trim().toLowerCase();
    var ek = String(r.Email || '').trim().toLowerCase();
    if (!(keySet[mk] || keySet[rawLow] || (ek && keySet[ek]))) return;
    if (!canUserApproveCamperPortrait(r.MaTrai)) return;
    var sr = getShirtRegRecordForCamper(r, DB);
    var pUrl = getCamperPortraitUrl(sr || r, DB);
    if (!pUrl) return;

    var ovEmail = (mk && overrides[mk]) || (rawLow && overrides[rawLow]) || '';
    if (ovEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ovEmail)) {
      r.Email = ovEmail;
      if (sr) sr.Email = ovEmail;
    }

    var keepMail = (decision === 'Đã duyệt' && r.TrangThaiMailDuyetAnh === 'Đã gửi mail Duyệt') ||
                   (decision === 'Yêu cầu tải lại' && r.TrangThaiMailDuyetAnh === 'Đã gửi mail Từ chối');
    r.TrangThaiDuyetAnh = decision;
    r.NguoiDuyetAnh = approver;
    r.ThoiGianDuyetAnh = t;
    r.GhiChuDuyetAnh = cleanNote;
    if (!keepMail) {
      r.TrangThaiMailDuyetAnh = '';
      r.ThoiGianMailDuyetAnh = '';
    }
    if (sr) {
      sr.TrangThaiDuyetAnh = decision;
      sr.NguoiDuyetAnh = approver;
      sr.ThoiGianDuyetAnh = t;
      sr.GhiChuDuyetAnh = cleanNote;
      if (!keepMail) {
        sr.TrangThaiMailDuyetAnh = '';
        sr.ThoiGianMailDuyetAnh = '';
      }
    } else if (Array.isArray(DB.shirtRegs)) {
      var camp = (DB.camps || []).find(function (c) { return c.MaTrai === r.MaTrai; }) || {};
      DB.shirtRegs.push({
        MSSV: r.MSSV,
        Email: r.Email,
        HoTen: r.HoTen,
        GioiTinh: r.GioiTinh,
        SDT: r.SDT || '',
        PhongO: r.PhongO || '',
        MaTrai: r.MaTrai,
        TenTrai: camp.TenTrai || r.MaTrai,
        MauAo: camp.MauAo || '',
        SizeAo: r.SizeAo || '',
        ThoiGianDKSize: r.ThoiGianDK || nowVNStr(),
        SoLanDoiSize: Number(r.SoLanDoiSize) || 0,
        NguoiCapNhat: u.fullName || 'BTC',
        GhiChu: '',
        LinkAnhChanDung: r.LinkAnhChanDung || '',
        FileIdAnhChanDung: r.FileIdAnhChanDung || '',
        ThoiGianTaiAnh: r.ThoiGianTaiAnh || '',
        DungLuongAnhKB: Number(r.DungLuongAnhKB) || 0,
        TrangThaiDuyetAnh: decision,
        NguoiDuyetAnh: approver,
        ThoiGianDuyetAnh: t,
        GhiChuDuyetAnh: cleanNote
      });
    }
  });
  syncClientShirtRegsToMainRegs(DB);
  return currentSeq;
}

function mergeFastPortraitReviewDeltaFromServer_(res, jobSeqMap) {
  if (!res || !DB || !Array.isArray(DB.regs)) return;
  if (res.mailQuota !== undefined && res.mailQuota >= 0) {
    updateAllMailQuotaBadges(res.mailQuota);
  }
  if (Array.isArray(res.newMailLogs) && res.newMailLogs.length > 0) {
    DB.mailLogs = res.newMailLogs.concat(Array.isArray(DB.mailLogs) ? DB.mailLogs : []).slice(0, 150);
  }
  var items = Array.isArray(res.updatedItems) ? res.updatedItems : (Array.isArray(res.updatedMailRecords) ? res.updatedMailRecords : []);
  if (!items.length) {
    if (APP.user && APP.gasDbLoaded) saveCachedScopedDb_(DB, APP.user, APP.mailQuota);
    return;
  }

  var touchedKeys = [];
  items.forEach(function (it) {
    if (!it) return;
    var mk = normMssvClient(it.MSSV).toLowerCase();
    var ek = String(it.Email || '').trim().toLowerCase();
    // Nếu người dùng vừa bấm thao tác mới hơn trên chính thẻ này khi request cũ đang bay -> không ghi đè trạng thái mới hơn!
    if (jobSeqMap) {
      var latestSeq = (mk && PORTRAIT_REVIEW_KEY_SEQ_MAP[mk]) || (ek && PORTRAIT_REVIEW_KEY_SEQ_MAP[ek]) || 0;
      var sentSeq = (mk && jobSeqMap[mk]) || (ek && jobSeqMap[ek]) || 0;
      if (sentSeq && latestSeq && latestSeq > sentSeq) return;
    }

    var reg = DB.regs.find(function (r) {
      return (mk && normMssvClient(r.MSSV).toLowerCase() === mk) ||
             (ek && String(r.Email || '').trim().toLowerCase() === ek);
    });
    if (!reg) return;
    var sr = getShirtRegRecordForCamper(reg, DB);

    ['Email', 'TrangThaiDuyetAnh', 'NguoiDuyetAnh', 'ThoiGianDuyetAnh', 'GhiChuDuyetAnh', 'TrangThaiMailDuyetAnh', 'ThoiGianMailDuyetAnh'].forEach(function (field) {
      if (it[field] !== undefined && (field !== 'Email' || it[field])) {
        reg[field] = it[field];
        if (sr) sr[field] = it[field];
      }
    });
    if (Number(it.DungLuongAnhKB) > 0) {
      reg.DungLuongAnhKB = Number(it.DungLuongAnhKB);
      if (sr) sr.DungLuongAnhKB = Number(it.DungLuongAnhKB);
    }
    if (it.TrangThaiMailDuyetAnh) touchedKeys.push(reg.MSSV || reg.Email);
  });

  syncClientShirtRegsToMainRegs(DB);
  if (APP.user && APP.gasDbLoaded) {
    saveCachedScopedDb_(DB, APP.user, APP.mailQuota);
  }
  if (touchedKeys.length > 0) {
    applyFastPortraitReviewDomPatch_(touchedKeys);
  }
}

function enqueuePortraitReviewServerSync_(job) {
  // Gộp thông minh các thao tác bấm nhanh liên tiếp cùng quyết định & ghi chú đang nằm chờ trong hàng đợi thành 1 gói RPC duy nhất!
  var tail = PORTRAIT_REVIEW_SYNC_QUEUE.length > 0 ? PORTRAIT_REVIEW_SYNC_QUEUE[PORTRAIT_REVIEW_SYNC_QUEUE.length - 1] : null;
  if (
    tail &&
    tail.decision === job.decision &&
    tail.note === job.note &&
    tail.sendEmail === job.sendEmail
  ) {
    job.targets.forEach(function (k) {
      if (tail.targets.indexOf(k) === -1) tail.targets.push(k);
    });
    Object.keys(job.emailOverrides || {}).forEach(function (ok) {
      tail.emailOverrides[ok] = job.emailOverrides[ok];
    });
    Object.keys(job.seqMap || {}).forEach(function (sk) {
      tail.seqMap[sk] = job.seqMap[sk];
    });
  } else {
    PORTRAIT_REVIEW_SYNC_QUEUE.push(job);
  }
  drainPortraitReviewServerSyncQueue_();
}

function drainPortraitReviewServerSyncQueue_() {
  if (PORTRAIT_REVIEW_SYNC_INFLIGHT) {
    var pendingTotal = PORTRAIT_REVIEW_SYNC_QUEUE.reduce(function (acc, j) { return acc + j.targets.length; }, 0);
    if (pendingTotal > 0) {
      setPortraitFastSyncIndicator_('syncing', '⏳ Đang lưu (' + pendingTotal + ' chờ)...');
    }
    return;
  }
  if (PORTRAIT_REVIEW_SYNC_QUEUE.length === 0) {
    setPortraitFastSyncIndicator_('saved', '✓ Đã lưu đồng bộ');
    return;
  }

  var job = PORTRAIT_REVIEW_SYNC_QUEUE.shift();
  PORTRAIT_REVIEW_SYNC_INFLIGHT = true;
  setPortraitFastSyncIndicator_(
    'syncing',
    job.sendEmail
      ? ('⏳ Đang lưu & gửi mail (' + job.targets.length + ')...')
      : ('⏳ Đang lưu (' + job.targets.length + ')...')
  );

  google.script.run.withSuccessHandler(function (res) {
    PORTRAIT_REVIEW_SYNC_INFLIGHT = false;
    if (!res || res.success === false) {
      setPortraitFastSyncIndicator_('error', '⚠ Lỗi lưu');
      showToast((res && res.message) || 'Không thể lưu trạng thái duyệt ảnh thẻ!', 'error');
      drainPortraitReviewServerSyncQueue_();
      return;
    }
    if (res.fastDelta) {
      mergeFastPortraitReviewDeltaFromServer_(res, job.seqMap);
    } else if (res.db) {
      applyLoadedGasDb(res);
    }
    if (job.sendEmail || job.targets.length > 1) {
      showPortraitReviewFastToast_(res.message || '✓ Đã lưu đồng bộ kết quả duyệt ảnh thẻ!', 'success');
    }
    drainPortraitReviewServerSyncQueue_();
  }).withFailureHandler(function (err) {
    PORTRAIT_REVIEW_SYNC_INFLIGHT = false;
    setPortraitFastSyncIndicator_('error', '⚠ Lỗi mạng');
    showToast('Lỗi kết nối máy chủ khi lưu duyệt ảnh thẻ: ' + (err && err.message ? err.message : err), 'error');
    drainPortraitReviewServerSyncQueue_();
  }).reviewCamperPortraitsGas(JSON.stringify({
    fastDelta: true,
    targets: job.targets,
    decision: job.decision,
    note: job.note || '',
    sendEmail: !!job.sendEmail,
    emailOverrides: job.emailOverrides || {},
    mailCustomNote: job.mailCustomNote || '',
    webAppUrl: job.webAppUrl || getDefaultPortalUrlForMail_(),
    _userCtx: buildClientUserContext()
  }));
}

function shouldAutoSendMailOnApprove_() {
  var chk = document.getElementById('chkPrAutoMailOnApprove');
  return !!(chk && chk.checked);
}

function getDefaultPortalUrlForMail_() {
  if (DB && DB.config && DB.config.WebAppUrl && /^https?:\/\//i.test(String(DB.config.WebAppUrl).trim())) {
    return String(DB.config.WebAppUrl).trim();
  }
  if (typeof window !== 'undefined' && window.location && /^https?:\/\//i.test(window.location.origin)) {
    return window.location.origin;
  }
  return 'https://traixuan.ktxhcmue.com';
}

function executeReviewCamperPortraits_(targetKeys, decision, noteStr, closeActiveModalAfter, optMailCfg) {
  if (!canAccessPortraitApprovalModule()) {
    showToast('Tài khoản của bạn không có quyền duyệt ảnh thẻ trại!', 'error');
    return;
  }
  var cleanKeys = (Array.isArray(targetKeys) ? targetKeys : []).map(function (k) {
    return String(k || '').trim();
  }).filter(Boolean);
  if (!cleanKeys.length) {
    showToast('Chưa chọn hồ sơ ảnh thẻ nào để thực hiện!', 'error');
    return;
  }

  var sendMailNow = !!(optMailCfg && optMailCfg.sendEmail);
  var emailOverrides = (optMailCfg && optMailCfg.emailOverrides) || {};
  var mailCustomNote = (optMailCfg && optMailCfg.mailCustomNote) || '';

  var seq = applyLocalPortraitReviewOptimistic_(cleanKeys, decision, noteStr, emailOverrides);
  cleanKeys.forEach(function (k) {
    delete PORTRAIT_REVIEW_SELECTED_KEYS[k];
  });

  if (closeActiveModalAfter) {
    closeModal();
  }

  if (APP.user && APP.gasDbLoaded) {
    saveCachedScopedDb_(DB, APP.user, APP.mailQuota);
  }

  // Vá trực tiếp thẻ DOM ngay lập tức (0ms phản hồi, không khóa giao diện, không chớp lưới ảnh)
  applyFastPortraitReviewDomPatch_(cleanKeys);

  var instantMsg = decision === 'Đã duyệt'
    ? ('✓ Đã duyệt đạt ' + cleanKeys.length + ' ảnh thẻ!')
    : (decision === 'Yêu cầu tải lại'
      ? ('✕ Đã từ chối ' + cleanKeys.length + ' ảnh thẻ' + (sendMailNow ? ' (đang gửi mail thông báo...)' : '!'))
      : ('↺ Đã chuyển ' + cleanKeys.length + ' ảnh về Chờ duyệt!'));
  showPortraitReviewFastToast_(instantMsg, decision === 'Yêu cầu tải lại' ? 'info' : 'success');

  if (!isGasRuntime()) {
    persistDb();
    return;
  }

  var seqMap = {};
  cleanKeys.forEach(function (k) {
    var s = k.toLowerCase();
    seqMap[s] = seq;
    var nk = normMssvClient(k).toLowerCase();
    if (nk) seqMap[nk] = seq;
  });

  enqueuePortraitReviewServerSync_({
    targets: cleanKeys,
    decision: decision,
    note: noteStr || '',
    sendEmail: sendMailNow,
    emailOverrides: emailOverrides,
    mailCustomNote: mailCustomNote,
    webAppUrl: (optMailCfg && optMailCfg.webAppUrl) || getDefaultPortalUrlForMail_(),
    seqMap: seqMap
  });
}

function approveSingleCamperPortrait(keyOrMssv, fromModal, forceSendMail) {
  var nk = normMssvClient(keyOrMssv);
  var reg = (DB.regs || []).find(function (r) {
    return (nk && normMssvClient(r.MSSV) === nk) || String(r.Email || '').toLowerCase() === String(keyOrMssv || '').toLowerCase();
  });
  if (!reg) return;
  if (!canUserApproveCamperPortrait(reg.MaTrai)) {
    showToast('Bạn chỉ được phép duyệt ảnh thẻ của Tiểu trại mình phụ trách!', 'error');
    return;
  }
  var sendMail = (forceSendMail !== undefined) ? !!forceSendMail : shouldAutoSendMailOnApprove_();
  executeReviewCamperPortraits_([reg.MSSV || reg.Email], 'Đã duyệt', '', !!fromModal, { sendEmail: sendMail });
}
window.approveSingleCamperPortrait = approveSingleCamperPortrait;

function resetSingleCamperPortraitPending(keyOrMssv, fromModal) {
  var nk = normMssvClient(keyOrMssv);
  var reg = (DB.regs || []).find(function (r) {
    return (nk && normMssvClient(r.MSSV) === nk) || String(r.Email || '').toLowerCase() === String(keyOrMssv || '').toLowerCase();
  });
  if (!reg) return;
  if (!canUserApproveCamperPortrait(reg.MaTrai)) {
    showToast('Bạn chỉ được phép thao tác trên Tiểu trại mình phụ trách!', 'error');
    return;
  }
  executeReviewCamperPortraits_([reg.MSSV || reg.Email], 'Chờ duyệt', '', !!fromModal);
}
window.resetSingleCamperPortraitPending = resetSingleCamperPortraitPending;

function batchApproveSelectedPortraits() {
  var keys = Object.keys(PORTRAIT_REVIEW_SELECTED_KEYS).filter(function (k) {
    return !!PORTRAIT_REVIEW_SELECTED_KEYS[k];
  });
  if (!keys.length) {
    showToast('Hãy tích chọn ít nhất 1 thẻ ảnh để duyệt hàng loạt!', 'info');
    return;
  }
  executeReviewCamperPortraits_(keys, 'Đã duyệt', '', false, { sendEmail: shouldAutoSendMailOnApprove_() });
}
window.batchApproveSelectedPortraits = batchApproveSelectedPortraits;

function approveAllFilteredPendingPortraits() {
  var pendingRegs = getFilteredPortraitReviewCampers_().filter(function (r) {
    var inf = getPortraitApprovalInfo_(r, DB);
    return inf.hasPhoto && inf.status === 'Chờ duyệt' && canUserApproveCamperPortrait(r.MaTrai);
  });
  if (!pendingRegs.length) {
    showToast('Không có ảnh nào đang ở trạng thái Chờ duyệt trong danh sách lọc hiện tại!', 'info');
    return;
  }
  var keys = pendingRegs.map(function (r) { return r.MSSV || r.Email; });
  openModal(
    'Xác nhận duyệt hàng loạt Ảnh thẻ trại',
    '<div class="space-y-2.5 text-xs text-slate-700 leading-relaxed">' +
      '<p>Bạn sắp phê duyệt đạt chuẩn in Thẻ trại cho <b class="text-emerald-700 text-sm">' + keys.length + ' ảnh chân dung đang Chờ duyệt</b> trong bộ lọc hiện tại.</p>' +
      '<div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-semibold">💡 Gợi ý: Hãy kiểm tra lướt qua lưới ảnh để chắc chắn các ảnh không đạt đã được tích chọn &amp; bấm <b>"✕ Từ chối đã chọn"</b> trước khi duyệt toàn bộ số còn lại.</div>' +
    '</div>',
    '<button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-slate-800 text-xs font-bold">Kiểm tra lại</button>' +
    '<button type="button" onclick="confirmApproveAllFilteredPendingPortraits()" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">✓ Xác nhận duyệt ' + keys.length + ' ảnh</button>'
  );
}
window.approveAllFilteredPendingPortraits = approveAllFilteredPendingPortraits;

function confirmApproveAllFilteredPendingPortraits() {
  var pendingRegs = getFilteredPortraitReviewCampers_().filter(function (r) {
    var inf = getPortraitApprovalInfo_(r, DB);
    return inf.hasPhoto && inf.status === 'Chờ duyệt' && canUserApproveCamperPortrait(r.MaTrai);
  });
  var keys = pendingRegs.map(function (r) { return r.MSSV || r.Email; });
  executeReviewCamperPortraits_(keys, 'Đã duyệt', '', true, { sendEmail: shouldAutoSendMailOnApprove_() });
}
window.confirmApproveAllFilteredPendingPortraits = confirmApproveAllFilteredPendingPortraits;

// =========================================================================
// V7.2: TỪ CHỐI ĐỒNG LOẠT CÁC ẢNH CHÂN DUNG KHÔNG ĐẠT (KÈM GỬI MAIL ĐỀ NGHỊ UPDATE LẠI)
// =========================================================================
function openBatchRejectPortraitsModal(sourceMode) {
  if (!canAccessPortraitApprovalModule()) {
    showToast('Tài khoản của bạn không có quyền từ chối ảnh thẻ trại!', 'error');
    return;
  }
  syncClientShirtRegsToMainRegs(DB);

  var mode = sourceMode || 'selected';
  var candidateRegs = [];

  if (mode === 'selected') {
    var selectedKeys = Object.keys(PORTRAIT_REVIEW_SELECTED_KEYS).filter(function (k) {
      return !!PORTRAIT_REVIEW_SELECTED_KEYS[k];
    });
    if (!selectedKeys.length) {
      showToast('Hãy tích chọn các thẻ ảnh không đạt trên lưới (hoặc bấm "⚡ Chọn < 300KB" / "✕ Từ chối loạt lọc")!', 'info');
      return;
    }
    var selMap = {};
    selectedKeys.forEach(function (k) {
      selMap[String(k).toLowerCase()] = true;
      var nk = normMssvClient(k).toLowerCase();
      if (nk) selMap[nk] = true;
    });
    candidateRegs = (DB.regs || []).filter(function (r) {
      var rk = String(r.MSSV || r.Email || '').toLowerCase();
      var nk = normMssvClient(r.MSSV).toLowerCase();
      if (!(selMap[rk] || (nk && selMap[nk]))) return false;
      return canUserApproveCamperPortrait(r.MaTrai) && getPortraitApprovalInfo_(r, DB).hasPhoto;
    });
  } else {
    // mode === 'filtered': lấy tất cả ảnh đang hiển thị theo bộ lọc hiện tại
    candidateRegs = getFilteredPortraitReviewCampers_().filter(function (r) {
      return canUserApproveCamperPortrait(r.MaTrai) && getPortraitApprovalInfo_(r, DB).hasPhoto;
    });
  }

  if (!candidateRegs.length) {
    showToast('Không có hồ sơ ảnh chân dung nào hợp lệ trong danh sách chọn để từ chối đồng loạt!', 'info');
    return;
  }

  var under300Count = 0;
  var withValidEmailCount = 0;
  var campCounts = {};
  candidateRegs.forEach(function (r) {
    campCounts[r.MaTrai] = (campCounts[r.MaTrai] || 0) + 1;
    var szInf = getCamperPortraitSizeInfo_(r, DB);
    if (szInf.isUnderMin) under300Count++;
    var em = resolveCamperEmailForPortraitMail_(r);
    if (em && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) withValidEmailCount++;
  });

  var campSummaryStr = Object.keys(campCounts).sort().map(function (mc) {
    return mc + ' (' + campCounts[mc] + ')';
  }).join(', ');

  var defaultBatchReason = '';
  if (under300Count > 0 && under300Count >= Math.ceil(candidateRegs.length * 0.5)) {
    defaultBatchReason = 'Ảnh có dung lượng thấp (< 300KB), dễ bị mờ / vỡ nét khi in Thẻ trại. Vui lòng tải lại file ảnh gốc chính diện, rõ khuôn mặt, dung lượng từ 300KB đến 15MB.';
  }

  var chipsHtml = PORTRAIT_REJECT_REASON_PRESETS.map(function (reason) {
    return '<button type="button" onclick="pickRejectReasonPreset(this, \'inpBatchRejectPortraitNote\')" data-reason="' + esc(reason) + '" class="reject-preset-chip text-left">' + esc(reason) + '</button>';
  }).join('');

  var quotaVal = (APP.mailQuota !== undefined && APP.mailQuota !== null && APP.mailQuota >= 0)
    ? APP.mailQuota
    : APP.mailQuotaRemaining;
  var quotaBadgeTxt = (quotaVal !== undefined && quotaVal !== null && quotaVal >= 0)
    ? ('📨 Hạn mức Gmail còn: ' + quotaVal + ' lượt')
    : '📨 Sẵn sàng gửi Gmail';

  var rowsHtml = candidateRegs.map(function (r, idx) {
    var rowKey = r.MSSV || r.Email;
    var mkNorm = normMssvClient(r.MSSV).toLowerCase() || String(rowKey || '').trim().toLowerCase();
    var szInf = getCamperPortraitSizeInfo_(r, DB);
    var apInf = getPortraitApprovalInfo_(r, DB);
    var em = resolveCamperEmailForPortraitMail_(r);
    var pInfo = getOriginalPortraitDriveUrls_(r, DB);

    return '<div class="px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-rose-50/40">' +
      '<label class="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">' +
        '<input type="checkbox" data-batch-reject-item-chk="' + esc(rowKey) + '" checked onchange="refreshBatchRejectModalCounter_()" class="w-4 h-4 accent-rose-700 rounded shrink-0">' +
        '<div class="w-9 h-11 rounded-md overflow-hidden border border-stone-300 bg-stone-100 shrink-0">' +
          (pInfo.rawUrl ? resolveDisplayPortraitImgHtml_(pInfo.viewUrl || pInfo.rawUrl, r.HoTen, 'w-full h-full object-cover', false) : '') +
        '</div>' +
        '<div class="min-w-0">' +
          '<div class="flex items-center gap-1.5 flex-wrap">' +
            '<span class="text-stone-400 font-bold text-[11px]">' + (idx + 1) + '.</span>' +
            '<span class="px-1.5 py-0.5 rounded bg-red-700 text-white text-[10px] font-extrabold">' + esc(r.MaTrai) + '</span>' +
            '<span class="font-extrabold text-slate-900 truncate">' + esc(r.HoTen) + '</span>' +
            '<span class="text-stone-500 font-semibold text-[11px]">(' + esc(r.MSSV) + ')</span>' +
          '</div>' +
          '<div class="flex items-center gap-1.5 flex-wrap mt-0.5 text-[10.5px]">' +
            (szInf.label
              ? ('<span class="px-1.5 py-0.5 rounded font-bold ' + (szInf.isUnderMin ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-sky-50 text-sky-800 border border-sky-200') + '">' + esc(szInf.label) + (szInf.isUnderMin ? ' (&lt;300KB)' : '') + '</span>')
              : '<span class="text-stone-400">Chưa rõ DL</span>') +
            '<span class="text-stone-500">Hiện tại: <b>' + esc(apInf.status) + '</b></span>' +
          '</div>' +
        '</div>' +
      '</label>' +
      '<div class="shrink-0 w-full sm:w-52">' +
        '<input type="email" data-batch-reject-email="' + esc(mkNorm) + '" value="' + esc(em) + '" placeholder="Gmail nhận thông báo..." class="w-full border ' + (em ? 'border-stone-200 bg-white' : 'border-amber-400 bg-amber-50') + ' rounded-lg px-2.5 py-1 text-[11.5px] font-semibold text-slate-800">' +
      '</div>' +
    '</div>';
  }).join('');

  openModal(
    'Từ chối đồng loạt Ảnh chân dung không đạt (' + candidateRegs.length + ' hồ sơ)',
    '<div class="space-y-3 text-xs">' +
      '<div class="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start sm:items-center justify-between gap-2 flex-wrap">' +
        '<div class="space-y-0.5">' +
          '<div class="font-extrabold text-rose-950 text-sm">Bạn đang chọn từ chối đồng loạt <span id="lblBatchRejectCountInline" class="text-rose-700 underline">' + candidateRegs.length + '</span> ảnh chân dung</div>' +
          '<div class="text-[11px] text-rose-900">Tiểu trại: <b>' + esc(campSummaryStr) + '</b>' +
            (under300Count > 0 ? (' • Có <b>' + under300Count + ' ảnh &lt; 300KB</b>') : '') +
            ' • Đã có Gmail: <b>' + withValidEmailCount + '/' + candidateRegs.length + '</b>' +
          '</div>' +
        '</div>' +
        '<span class="px-2.5 py-1 rounded-full bg-white border border-rose-300 font-extrabold text-rose-800 text-[11px]">' + esc(quotaBadgeTxt) + '</span>' +
      '</div>' +

      '<div>' +
        '<label class="block font-extrabold text-slate-800 mb-1.5">1. Chọn nhanh lý do không đạt chung (bấm để chèn):</label>' +
        '<div class="flex flex-wrap gap-1.5">' + chipsHtml + '</div>' +
      '</div>' +

      '<div>' +
        '<label class="block font-extrabold text-slate-800 mb-1">2. Lý do từ chối &amp; yêu cầu cập nhật lại (hiển thị trên Cổng đăng ký &amp; trong Email) <span class="text-red-600">*</span></label>' +
        '<textarea id="inpBatchRejectPortraitNote" rows="2" placeholder="Nhập lý do không đạt để các Trại sinh tải lại ảnh chân dung đúng chuẩn (300KB – 15MB)..." class="w-full border border-stone-300 rounded-xl px-3 py-2 focus:border-rose-600 focus:outline-none font-semibold text-slate-800">' + esc(defaultBatchReason) + '</textarea>' +
      '</div>' +

      '<div class="p-3 rounded-xl bg-amber-50/80 border border-amber-200 space-y-1.5">' +
        '<label class="inline-flex items-start gap-2 cursor-pointer select-none">' +
          '<input type="checkbox" id="chkBatchRejectSendMailNow" checked class="w-4 h-4 mt-0.5 accent-rose-700 rounded">' +
          '<span class="font-extrabold text-slate-900">📧 Đồng thời gửi luôn Email thông báo từ chối &amp; đề nghị cập nhật lại ảnh mới (300KB – 15MB) tới các Trại sinh có Gmail</span>' +
        '</label>' +
        '<div class="pl-6 text-[11px] text-stone-600">Các hồ sơ chưa có Gmail vẫn sẽ được chuyển sang trạng thái <b>"✕ Yêu cầu tải lại"</b> ngay lập tức trên hệ thống (bạn có thể điền bổ sung Gmail ở danh sách bên dưới hoặc gửi bù sau).</div>' +
      '</div>' +

      '<div class="border border-stone-200 rounded-xl overflow-hidden">' +
        '<div class="px-3 py-2 bg-stone-100 border-b border-stone-200 flex items-center justify-between gap-2 flex-wrap font-extrabold text-slate-800">' +
          '<span>3. Danh sách Trại sinh áp dụng (<span id="lblBatchRejectCheckedCount">' + candidateRegs.length + '</span>/' + candidateRegs.length + ')</span>' +
          '<span class="text-[11px] font-semibold text-stone-500">Bỏ tích nếu muốn giữ lại bất kỳ ảnh nào</span>' +
        '</div>' +
        '<div id="batchRejectTargetList" class="max-h-56 overflow-y-auto divide-y divide-stone-100 bg-white">' + rowsHtml + '</div>' +
      '</div>' +
    '</div>',
    '<button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-slate-800 text-xs font-bold">Hủy</button>' +
    '<button type="button" id="btnConfirmBatchRejectPortraits" onclick="confirmBatchRejectPortraits()" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm">✕ Xác nhận Từ chối đồng loạt (' + candidateRegs.length + ' ảnh)</button>',
    'max-w-2xl'
  );
}
window.openBatchRejectPortraitsModal = openBatchRejectPortraitsModal;

function refreshBatchRejectModalCounter_() {
  var chks = document.querySelectorAll('input[data-batch-reject-item-chk]');
  var checkedCount = 0;
  Array.prototype.forEach.call(chks, function (c) {
    if (c.checked) checkedCount++;
  });
  var lbl1 = document.getElementById('lblBatchRejectCountInline');
  var lbl2 = document.getElementById('lblBatchRejectCheckedCount');
  var btn = document.getElementById('btnConfirmBatchRejectPortraits');
  if (lbl1) lbl1.innerText = String(checkedCount);
  if (lbl2) lbl2.innerText = String(checkedCount);
  if (btn) {
    btn.disabled = checkedCount === 0;
    btn.classList.toggle('opacity-45', checkedCount === 0);
    btn.innerText = checkedCount > 0
      ? ('✕ Xác nhận Từ chối đồng loạt (' + checkedCount + ' ảnh)')
      : 'Chưa chọn ảnh nào';
  }
}
window.refreshBatchRejectModalCounter_ = refreshBatchRejectModalCounter_;

function confirmBatchRejectPortraits() {
  var note = String((document.getElementById('inpBatchRejectPortraitNote') || {}).value || '').trim();
  if (!note) {
    showToast('Vui lòng chọn nhanh hoặc nhập lý do từ chối để Trại sinh biết cách cập nhật lại ảnh!', 'error');
    var noteEl = document.getElementById('inpBatchRejectPortraitNote');
    if (noteEl) noteEl.focus();
    return;
  }

  var chks = document.querySelectorAll('input[data-batch-reject-item-chk]');
  var chosenKeys = [];
  Array.prototype.forEach.call(chks, function (c) {
    if (c.checked) {
      var k = String(c.getAttribute('data-batch-reject-item-chk') || '').trim();
      if (k) chosenKeys.push(k);
    }
  });

  if (!chosenKeys.length) {
    showToast('Hãy giữ tích chọn ít nhất 1 hồ sơ trong danh sách để từ chối!', 'error');
    return;
  }

  var sendNow = !!((document.getElementById('chkBatchRejectSendMailNow') || {}).checked);
  var overrides = {};
  var emailInputs = document.querySelectorAll('input[data-batch-reject-email]');
  Array.prototype.forEach.call(emailInputs, function (inp) {
    var k = String(inp.getAttribute('data-batch-reject-email') || '').trim().toLowerCase();
    var v = String(inp.value || '').trim().toLowerCase();
    if (k && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      overrides[k] = v;
    }
  });

  executeReviewCamperPortraits_(chosenKeys, 'Yêu cầu tải lại', note, true, {
    sendEmail: sendNow,
    emailOverrides: overrides
  });
}
window.confirmBatchRejectPortraits = confirmBatchRejectPortraits;

function openRejectPortraitModal(keyOrMssv) {
  var nk = normMssvClient(keyOrMssv);
  var reg = (DB.regs || []).find(function (r) {
    return (nk && normMssvClient(r.MSSV) === nk) || String(r.Email || '').toLowerCase() === String(keyOrMssv || '').toLowerCase();
  });
  if (!reg) return;
  if (!canUserApproveCamperPortrait(reg.MaTrai)) {
    showToast('Bạn chỉ được phép duyệt ảnh thẻ của Tiểu trại mình phụ trách!', 'error');
    return;
  }
  var sr = getShirtRegRecordForCamper(reg, DB);
  var pInfo = getOriginalPortraitDriveUrls_(sr || reg, DB);
  var apInfo = getPortraitApprovalInfo_(sr || reg, DB);
  var szInfo = getCamperPortraitSizeInfo_(sr || reg, DB);
  var rowKey = reg.MSSV || reg.Email;
  var camperEmail = resolveCamperEmailForPortraitMail_(reg);

  var chipsHtml = PORTRAIT_REJECT_REASON_PRESETS.map(function (reason) {
    return '<button type="button" onclick="pickRejectReasonPreset(this, \'inpRejectPortraitNote\')" data-reason="' + esc(reason) + '" class="reject-preset-chip text-left">' + esc(reason) + '</button>';
  }).join('');

  var defaultNote = apInfo.status === 'Yêu cầu tải lại'
    ? apInfo.note
    : (szInfo.isUnderMin ? ('Ảnh có dung lượng quá thấp (' + szInfo.label + ' < 300KB), dễ bị vỡ nét khi in Thẻ trại. Vui lòng chọn file ảnh gốc sắc nét từ 300KB đến 15MB.') : '');

  openModal(
    'Từ chối Ảnh thẻ & Đề nghị cập nhật lại – ' + (reg.HoTen || reg.MSSV),
    '<div class="space-y-3 text-xs">' +
      '<div class="flex items-center gap-3 p-2.5 rounded-xl bg-stone-50 border border-stone-200">' +
        '<div class="w-14 h-18 rounded-lg overflow-hidden border border-stone-300 bg-stone-200 shrink-0">' +
          (pInfo.rawUrl ? resolveDisplayPortraitImgHtml_(pInfo.viewUrl || pInfo.rawUrl, reg.HoTen, 'w-full h-full object-cover', false) : '') +
        '</div>' +
        '<div>' +
          '<div class="font-extrabold text-slate-900 text-sm">' + esc(reg.HoTen) + '</div>' +
          '<div class="text-stone-600 font-semibold">MSSV: <b>' + esc(reg.MSSV) + '</b> • Tiểu trại: <b class="text-red-700">' + esc(reg.MaTrai) + '</b>' +
            (szInfo.label ? (' • Dung lượng: <b class="' + (szInfo.isUnderMin ? 'text-rose-700' : 'text-sky-800') + '">' + esc(szInfo.label) + '</b>') : '') +
          '</div>' +
          '<div class="text-[11px] text-stone-500 mt-0.5">Khi xác nhận từ chối, Trại sinh sẽ thấy rõ lý do này trên cổng đăng ký và nhận Email đề nghị tải lại ảnh mới (300KB – 15MB).</div>' +
        '</div>' +
      '</div>' +
      '<div>' +
        '<label class="block font-extrabold text-slate-800 mb-1.5">Chọn nhanh lý do từ chối (bấm để điền):</label>' +
        '<div class="flex flex-wrap gap-1.5">' + chipsHtml + '</div>' +
      '</div>' +
      '<div>' +
        '<label class="block font-extrabold text-slate-800 mb-1">Lý do cụ thể &amp; hướng dẫn Trại sinh cập nhật lại ảnh <span class="text-red-600">*</span></label>' +
        '<textarea id="inpRejectPortraitNote" rows="3" placeholder="Nhập lý do cụ thể để Trại sinh biết cách chọn lại ảnh chuẩn làm Thẻ trại (300KB – 15MB)..." class="w-full border border-stone-300 rounded-xl px-3 py-2 focus:border-red-600 focus:outline-none font-semibold text-slate-800">' + esc(defaultNote) + '</textarea>' +
      '</div>' +
      '<div class="p-3 rounded-xl bg-rose-50/80 border border-rose-200 space-y-2">' +
        '<label class="inline-flex items-start gap-2 cursor-pointer select-none">' +
          '<input type="checkbox" id="chkSendRejectPortraitMailNow" checked class="w-4 h-4 mt-0.5 accent-rose-700 rounded">' +
          '<span class="font-extrabold text-rose-900">📧 Đồng thời gửi ngay Email thông báo từ chối &amp; đề nghị Trại sinh cập nhật lại ảnh chân dung mới</span>' +
        '</label>' +
        '<div class="flex items-center gap-2 flex-wrap pl-6">' +
          '<span class="text-[11px] font-bold text-stone-600">Gmail nhận thông báo:</span>' +
          '<input type="email" id="inpRejectPortraitCamperEmail" value="' + esc(camperEmail) + '" placeholder="Nhập Gmail của Trại sinh..." class="flex-1 min-w-[200px] border border-rose-300 rounded-lg px-2.5 py-1.5 bg-white font-semibold text-slate-800">' +
        '</div>' +
      '</div>' +
    '</div>',
    '<button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-slate-800 text-xs font-bold">Hủy</button>' +
    '<button type="button" onclick="confirmRejectCamperPortrait(\'' + esc(rowKey) + '\')" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold">✕ Xác nhận Từ chối &amp; Đề nghị update lại</button>'
  );
}
window.openRejectPortraitModal = openRejectPortraitModal;

function pickRejectReasonPreset(btnEl, targetTextareaId) {
  if (!btnEl) return;
  var reason = btnEl.getAttribute('data-reason') || '';
  var inp = document.getElementById(targetTextareaId || 'inpRejectPortraitNote') || document.getElementById('inpBatchRejectPortraitNote');
  if (!inp) return;
  var cur = String(inp.value || '').trim();
  if (!cur) inp.value = reason;
  else if (cur.indexOf(reason) === -1) inp.value = cur + '; ' + reason;
  inp.focus();
}
window.pickRejectReasonPreset = pickRejectReasonPreset;

function confirmRejectCamperPortrait(keyOrMssv) {
  var note = String((document.getElementById('inpRejectPortraitNote') || {}).value || '').trim();
  if (!note) {
    showToast('Vui lòng chọn hoặc nhập lý do yêu cầu Trại sinh tải lại ảnh thẻ!', 'error');
    return;
  }
  var sendNow = !!((document.getElementById('chkSendRejectPortraitMailNow') || {}).checked);
  var emailVal = String((document.getElementById('inpRejectPortraitCamperEmail') || {}).value || '').trim().toLowerCase();
  if (sendNow && (!emailVal || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal))) {
    showToast('Vui lòng nhập đúng địa chỉ Gmail của Trại sinh để gửi mail đề nghị cập nhật lại (hoặc bỏ tích gửi mail)!', 'error');
    return;
  }
  var overrides = {};
  if (emailVal) {
    var nk = normMssvClient(keyOrMssv).toLowerCase();
    if (nk) overrides[nk] = emailVal;
    overrides[String(keyOrMssv || '').trim().toLowerCase()] = emailVal;
  }
  executeReviewCamperPortraits_([keyOrMssv], 'Yêu cầu tải lại', note, true, {
    sendEmail: sendNow,
    emailOverrides: overrides
  });
}
window.confirmRejectCamperPortrait = confirmRejectCamperPortrait;

function exportPortraitApprovalExcel() {
  if (!canAccessPortraitApprovalModule()) return;
  syncClientShirtRegsToMainRegs(DB);
  var approvableCodes = getApprovableCampsForPortrait();
  var allowedSet = {};
  approvableCodes.forEach(function (mc) { allowedSet[mc] = true; });
  var selCampEl = document.getElementById('fltPrCamp');
  var campVal = selCampEl ? selCampEl.value : 'ALL';

  var campMap = {};
  (DB.camps || []).forEach(function (c) { campMap[c.MaTrai] = c; });

  var scopedRegs = (DB.regs || []).filter(function (r) {
    if (!allowedSet[r.MaTrai]) return false;
    if (campVal && campVal !== 'ALL' && campVal !== '__NONE__' && r.MaTrai !== campVal) return false;
    return true;
  });

  var approvedRows = [];
  var pendingOrRejectedRows = [];

  scopedRegs.forEach(function (r) {
    var sr = getShirtRegRecordForCamper(r, DB);
    var cObj = campMap[r.MaTrai] || {};
    var pInfo = getOriginalPortraitDriveUrls_(sr || r, DB);
    var apInfo = getPortraitApprovalInfo_(sr || r, DB);
    var szVal = (sr && sr.SizeAo) || r.SizeAo || '';
    var viewUrl = pInfo.fileId ? pInfo.viewUrl : ((pInfo.rawUrl && pInfo.rawUrl.indexOf('http') === 0) ? pInfo.rawUrl : '');
    var dlUrl = pInfo.fileId ? pInfo.downloadUrl : viewUrl;

    var szInf = getCamperPortraitSizeInfo_(sr || r, DB);
    if (apInfo.hasPhoto && apInfo.status === 'Đã duyệt') {
      approvedRows.push({
        'STT': approvedRows.length + 1,
        'Mã Trại': r.MaTrai,
        'Tên Tiểu trại': cObj.TenTrai || r.MaTrai,
        'MSSV': r.MSSV,
        'Họ và tên': r.HoTen,
        'Giới tính': r.GioiTinh,
        'Phòng KTX': r.PhongO || '',
        'Số điện thoại': r.SDT || '',
        'Size áo': szVal,
        'Dung lượng Ảnh gốc': szInf.label || 'Chưa đo',
        'Trạng thái duyệt': 'Đã duyệt',
        'Người duyệt': apInfo.reviewer || '',
        'Thời gian duyệt': apInfo.time || '',
        'Mail thông báo': apInfo.mailStatus || 'Chưa gửi',
        'Link xem Ảnh gốc (Drive)': viewUrl,
        'Link tải trực tiếp File gốc in thẻ': dlUrl
      });
    } else {
      pendingOrRejectedRows.push({
        'STT': pendingOrRejectedRows.length + 1,
        'Mã Trại': r.MaTrai,
        'Tên Tiểu trại': cObj.TenTrai || r.MaTrai,
        'MSSV': r.MSSV,
        'Họ và tên': r.HoTen,
        'Giới tính': r.GioiTinh,
        'Phòng KTX': r.PhongO || '',
        'Số điện thoại': r.SDT || '',
        'Email': r.Email || '',
        'Size áo': szVal || 'Chưa ĐK',
        'Dung lượng Ảnh': apInfo.hasPhoto ? (szInf.label || 'Chưa đo') : '',
        'Trạng thái Ảnh thẻ': apInfo.hasPhoto ? apInfo.status : 'Chưa nộp ảnh',
        'Lý do / Ghi chú duyệt': apInfo.note || '',
        'Người kiểm tra': apInfo.reviewer || '',
        'Mail thông báo': apInfo.mailStatus || 'Chưa gửi',
        'Link Ảnh hiện tại (nếu có)': viewUrl
      });
    }
  });

  var wb = XLSX.utils.book_new();
  var ws1 = XLSX.utils.json_to_sheet(approvedRows.length ? approvedRows : [{ 'Thông báo': 'Chưa có ảnh thẻ nào ở trạng thái Đã duyệt trong phạm vi lọc' }]);
  var ws2 = XLSX.utils.json_to_sheet(pendingOrRejectedRows.length ? pendingOrRejectedRows : [{ 'Thông báo': 'Tất cả Trại sinh đều đã có ảnh thẻ Đã duyệt!' }]);
  XLSX.utils.book_append_sheet(wb, ws1, 'AnhThe_DaDuyet_InThe');
  XLSX.utils.book_append_sheet(wb, ws2, 'ChoDuyet_TaiLai_ChuaNop');
  var scopeTag = isGlobalPortraitApprover() ? (campVal && campVal !== 'ALL' ? campVal : '15TieuTrai') : (approvableCodes.join('_') || 'TieuTrai');
  XLSX.writeFile(wb, 'DuyetAnhTheTrai_Xuan2027_' + scopeTag + '.xlsx');
  showToast('✓ Đã xuất file Excel danh sách Ảnh thẻ đã duyệt & cần bổ sung!');
}
window.exportPortraitApprovalExcel = exportPortraitApprovalExcel;

// =========================================================================
// V7.1: ĐỒNG BỘ DUNG LƯỢNG ẢNH TỪ GOOGLE DRIVE & GỬI MAIL ĐÃ DUYỆT / TỪ CHỐI ẢNH CHÂN DUNG
// =========================================================================
var PORTRAIT_SIZE_SYNC_ROUNDS = 0;
function scheduleBackgroundPortraitSizeBackfill_() {
  if (PORTRAIT_SIZE_SYNC_BUSY || PORTRAIT_SIZE_SYNC_ROUNDS >= 8) return;
  if (!isGasRuntime() || !APP.gasDbLoaded || SESSION_RESUME_INFLIGHT) return;
  if (!DB || !Array.isArray(DB.regs) || !APP.user) return;
  var hasMissingDriveSize = DB.regs.some(function (r) {
    if (!isCamperRoleUser() && !canUserViewCamp(r.MaTrai)) return false;
    var szInf = getCamperPortraitSizeInfo_(r, DB);
    return szInf.hasPhoto && szInf.hasDriveId && !(szInf.kb > 0);
  });
  if (!hasMissingDriveSize) return;
  PORTRAIT_SIZE_SYNC_BUSY = true;
  PORTRAIT_SIZE_SYNC_ROUNDS++;
  setTimeout(function () {
    google.script.run.withSuccessHandler(function (res) {
      PORTRAIT_SIZE_SYNC_BUSY = false;
      if (!res || res.success === false) return;
      if (res.fastSizeDelta && Array.isArray(res.sizeItems) && res.sizeItems.length > 0) {
        var kbByFid = {};
        var kbByMssv = {};
        var touchedKeys = [];
        res.sizeItems.forEach(function (it) {
          if (!it || !(Number(it.DungLuongAnhKB) > 0)) return;
          if (it.FileIdAnhChanDung) kbByFid[it.FileIdAnhChanDung] = Number(it.DungLuongAnhKB);
          var mk = normMssvClient(it.MSSV).toLowerCase();
          if (mk) kbByMssv[mk] = Number(it.DungLuongAnhKB);
        });
        (DB.shirtRegs || []).forEach(function (sr) {
          var fid = extractDriveFileIdFromPortrait_(sr);
          var mk = normMssvClient(sr.MSSV).toLowerCase();
          var val = (fid && kbByFid[fid]) || (mk && kbByMssv[mk]) || 0;
          if (val > 0 && !(Number(sr.DungLuongAnhKB) > 0)) sr.DungLuongAnhKB = val;
        });
        (DB.regs || []).forEach(function (r) {
          var fid = extractDriveFileIdFromPortrait_(r);
          var mk = normMssvClient(r.MSSV).toLowerCase();
          var val = (fid && kbByFid[fid]) || (mk && kbByMssv[mk]) || 0;
          if (val > 0 && !(Number(r.DungLuongAnhKB) > 0)) {
            r.DungLuongAnhKB = val;
            touchedKeys.push(r.MSSV || r.Email);
          }
        });
        syncClientShirtRegsToMainRegs(DB);
        if (APP.user && APP.gasDbLoaded) saveCachedScopedDb_(DB, APP.user, APP.mailQuota);
        if (touchedKeys.length > 0) applyFastPortraitReviewDomPatch_(touchedKeys);
        if (res.remainingCount > 0) {
          scheduleBackgroundPortraitSizeBackfill_();
        }
        return;
      }
      if (res.db && res.syncedCount > 0 && !PORTRAIT_REVIEW_SYNC_INFLIGHT && PORTRAIT_REVIEW_SYNC_QUEUE.length === 0) {
        applyLoadedGasDb(res);
        renderCurrentAndGlobal();
      }
    }).withFailureHandler(function () {
      PORTRAIT_SIZE_SYNC_BUSY = false;
    }).syncPortraitFileSizesFromDriveGas(JSON.stringify({
      fastSizeDelta: true,
      forceAll: false,
      _userCtx: buildClientUserContext()
    }));
  }, 500);
}

function resolveCamperEmailForPortraitMail_(reg) {
  if (!reg) return '';
  var sr = getShirtRegRecordForCamper(reg, DB);
  var em = String((sr && sr.Email) || reg.Email || '').trim();
  if (!em && Array.isArray(DB.students)) {
    var nk = normMssvClient(reg.MSSV);
    var sv = DB.students.find(function (s) { return nk && normMssvClient(s.MSSV) === nk; });
    if (sv && sv.Email) em = String(sv.Email).trim();
  }
  return em;
}

function sendSinglePortraitReviewMail(keyOrMssv, closeModalFirst) {
  if (!canAccessPortraitApprovalModule()) {
    showToast('Tài khoản của bạn không có quyền gửi mail kết quả duyệt ảnh thẻ!', 'error');
    return;
  }
  var nk = normMssvClient(keyOrMssv);
  var reg = (DB.regs || []).find(function (r) {
    return (nk && normMssvClient(r.MSSV) === nk) || String(r.Email || '').toLowerCase() === String(keyOrMssv || '').toLowerCase();
  });
  if (!reg) return;
  if (!canUserApproveCamperPortrait(reg.MaTrai)) {
    showToast('Bạn chỉ được phép gửi mail duyệt ảnh cho Tiểu trại mình phụ trách!', 'error');
    return;
  }
  var apInfo = getPortraitApprovalInfo_(reg, DB);
  if (!apInfo.hasPhoto || (apInfo.status !== 'Đã duyệt' && apInfo.status !== 'Yêu cầu tải lại')) {
    showToast('Hãy bấm Duyệt đạt hoặc Từ chối ảnh thẻ trước khi gửi mail thông báo kết quả!', 'info');
    return;
  }

  var existingEmail = resolveCamperEmailForPortraitMail_(reg);
  var overrides = {};
  if (!existingEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(existingEmail)) {
    var entered = window.prompt(
      'Trại sinh ' + (reg.HoTen || reg.MSSV) + ' chưa có địa chỉ Gmail trên hồ sơ.\nVui lòng nhập Gmail của Trại sinh để gửi thông báo ' +
      (apInfo.status === 'Đã duyệt' ? 'ĐÃ DUYỆT ẢNH THẺ' : 'TỪ CHỐI & ĐỀ NGHỊ CẬP NHẬT LẠI ẢNH') + ':',
      existingEmail || ''
    );
    if (entered === null) return;
    var cleanEntered = String(entered || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEntered)) {
      showToast('Địa chỉ Gmail không hợp lệ!', 'error');
      return;
    }
    if (nk) overrides[nk.toLowerCase()] = cleanEntered;
    overrides[String(reg.MSSV || '').trim().toLowerCase()] = cleanEntered;
    existingEmail = cleanEntered;
  }

  if (closeModalFirst) closeModal();

  if (!isGasRuntime()) {
    showToast('✓ [Chế độ Demo] Đã mô phỏng gửi mail ' + apInfo.status + ' tới ' + existingEmail);
    return;
  }

  showPortraitReviewFastToast_('📧 Đang gửi email "' + apInfo.status + '" tới ' + existingEmail + '...', 'info');
  google.script.run.withSuccessHandler(function (res) {
    if (!res || res.success === false) {
      showToast((res && res.message) || 'Không thể gửi email thông báo duyệt ảnh!', 'error');
      return;
    }
    if (res.fastDelta) {
      mergeFastPortraitReviewDeltaFromServer_(res, null);
    } else if (res.db) {
      applyLoadedGasDb(res);
      renderCurrentAndGlobal();
    }
    showPortraitReviewFastToast_(res.message || ('✓ Đã gửi email thông báo tới ' + existingEmail + '!'), 'success');
  }).withFailureHandler(function (err) {
    showToast('Lỗi kết nối khi gửi email: ' + (err && err.message ? err.message : err), 'error');
  }).sendPortraitReviewEmailsGas(JSON.stringify({
    fastDelta: true,
    filterMode: 'targets',
    targetKeys: [reg.MSSV || reg.Email],
    emailOverrides: overrides,
    forceResend: true,
    webAppUrl: getDefaultPortalUrlForMail_(),
    _userCtx: buildClientUserContext()
  }));
}
window.sendSinglePortraitReviewMail = sendSinglePortraitReviewMail;

function getCandidatesForPortraitReviewMail_(filterMode, campVal) {
  var approvableCodes = getApprovableCampsForPortrait();
  var allowedSet = {};
  approvableCodes.forEach(function (mc) { allowedSet[mc] = true; });

  return (DB.regs || []).filter(function (r) {
    if (!allowedSet[r.MaTrai]) return false;
    if (campVal && campVal !== 'ALL' && r.MaTrai !== campVal) return false;
    var ap = getPortraitApprovalInfo_(r, DB);
    if (!ap.hasPhoto) return false;
    if (ap.status !== 'Đã duyệt' && ap.status !== 'Yêu cầu tải lại') return false;
    var isAppr = ap.status === 'Đã duyệt';
    var alreadySent = (isAppr && ap.mailStatus === 'Đã gửi mail Duyệt') ||
                      (!isAppr && ap.mailStatus === 'Đã gửi mail Từ chối');
    if (filterMode === 'rejected_unsent') return !isAppr && !alreadySent;
    if (filterMode === 'rejected_all') return !isAppr;
    if (filterMode === 'approved_unsent') return isAppr && !alreadySent;
    if (filterMode === 'approved_all') return isAppr;
    if (filterMode === 'both_unsent') return !alreadySent;
    return true;
  });
}

function openPortraitReviewMailModal(prefillMode) {
  if (!canAccessPortraitApprovalModule()) {
    showToast('Chức năng gửi mail kết quả duyệt ảnh thẻ chỉ dành cho Admin, Thường trực BTC, Thành viên BTC, Trại trưởng và Trại phó!', 'error');
    return;
  }
  syncClientShirtRegsToMainRegs(DB);
  refreshLiveMailQuota(true);

  var isGlobal = isGlobalPortraitApprover();
  var approvableCodes = getApprovableCampsForPortrait();
  var allowedSet = {};
  approvableCodes.forEach(function (mc) { allowedSet[mc] = true; });
  var approvableCampsObjs = (DB.camps || []).filter(function (c) { return !!allowedSet[c.MaTrai]; });

  var activePrCampEl = document.getElementById('fltPrCamp');
  var initCamp = (activePrCampEl && activePrCampEl.value && activePrCampEl.value !== '__NONE__')
    ? activePrCampEl.value
    : (isGlobal || approvableCampsObjs.length > 1 ? 'ALL' : (approvableCampsObjs[0] ? approvableCampsObjs[0].MaTrai : 'ALL'));

  // Tự động chọn chế độ thông minh: ưu tiên ảnh Từ chối chưa gửi mail -> Đã duyệt chưa gửi mail -> Cả hai
  var defaultMode = prefillMode || '';
  if (!defaultMode) {
    if (getCandidatesForPortraitReviewMail_('rejected_unsent', initCamp).length > 0) defaultMode = 'rejected_unsent';
    else if (getCandidatesForPortraitReviewMail_('approved_unsent', initCamp).length > 0) defaultMode = 'approved_unsent';
    else if (getCandidatesForPortraitReviewMail_('rejected_all', initCamp).length > 0) defaultMode = 'rejected_all';
    else defaultMode = 'approved_all';
  }

  var campOptionsHtml = '';
  if (isGlobal) {
    campOptionsHtml = '<option value="ALL"' + (initCamp === 'ALL' ? ' selected' : '') + '>Tất cả 15 Tiểu trại</option>' +
      approvableCampsObjs.map(function (c) {
        return '<option value="' + esc(c.MaTrai) + '"' + (c.MaTrai === initCamp ? ' selected' : '') + '>' + esc(c.MaTrai) + ' – ' + esc(c.TenTrai) + '</option>';
      }).join('');
  } else if (approvableCampsObjs.length > 1) {
    campOptionsHtml = '<option value="ALL"' + (initCamp === 'ALL' ? ' selected' : '') + '>Các Tiểu trại phụ trách (' + approvableCampsObjs.length + ')</option>' +
      approvableCampsObjs.map(function (c) {
        return '<option value="' + esc(c.MaTrai) + '"' + (c.MaTrai === initCamp ? ' selected' : '') + '>' + esc(c.MaTrai) + ' – ' + esc(c.TenTrai) + '</option>';
      }).join('');
  } else if (approvableCampsObjs.length === 1) {
    var onlyC = approvableCampsObjs[0];
    campOptionsHtml = '<option value="' + esc(onlyC.MaTrai) + '" selected>' + esc(onlyC.MaTrai) + ' – ' + esc(onlyC.TenTrai) + ' (Trại phụ trách)</option>';
  } else {
    campOptionsHtml = '<option value="__NONE__">Chưa gán Tiểu trại phụ trách</option>';
  }

  var quotaTxt = (APP.mailQuotaRemaining !== null && APP.mailQuotaRemaining !== undefined && APP.mailQuotaRemaining >= 0)
    ? (APP.mailQuotaRemaining + ' lượt còn lại hôm nay')
    : 'Đang kiểm tra...';

  openModal(
    'Gửi Email thông báo Đã duyệt / Từ chối Ảnh chân dung Thẻ trại',
    '<div class="space-y-3 text-xs">' +
      '<div class="p-3 rounded-xl bg-gradient-to-r from-red-50 via-amber-50 to-emerald-50 border border-amber-200 flex items-center justify-between gap-2 flex-wrap">' +
        '<div>' +
          '<div class="font-extrabold text-slate-900">Phát hành thông báo kết quả kiểm duyệt Ảnh thẻ trại</div>' +
          '<div class="text-[11px] text-stone-600">Ảnh bị từ chối sẽ nhận kèm <b>lý do chi tiết &amp; nút cập nhật lại ảnh gốc (300KB – 15MB)</b>.</div>' +
        '</div>' +
        '<span class="px-2.5 py-1 rounded-full bg-white border border-amber-300 font-extrabold text-red-800 text-[11px]">📨 Hạn mức Gmail: ' + esc(quotaTxt) + '</span>' +
      '</div>' +

      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">' +
        '<div>' +
          '<label class="block font-extrabold text-slate-800 mb-1">1. Nhóm kết quả cần gửi Email:</label>' +
          '<select id="selPrMailMode" onchange="refreshPortraitReviewMailPreviewList()" class="w-full border border-stone-300 rounded-xl px-3 py-2 bg-white font-bold text-slate-800">' +
            '<option value="rejected_unsent"' + (defaultMode === 'rejected_unsent' ? ' selected' : '') + '>✕ Ảnh Từ chối / Đề nghị tải lại (Chưa gửi mail)</option>' +
            '<option value="rejected_all"' + (defaultMode === 'rejected_all' ? ' selected' : '') + '>✕ Tất cả ảnh Từ chối / Đề nghị tải lại (Gửi mới &amp; gửi lại)</option>' +
            '<option value="approved_unsent"' + (defaultMode === 'approved_unsent' ? ' selected' : '') + '>✓ Ảnh Đã duyệt đạt (Chưa gửi mail xác nhận)</option>' +
            '<option value="approved_all"' + (defaultMode === 'approved_all' ? ' selected' : '') + '>✓ Tất cả ảnh Đã duyệt đạt</option>' +
            '<option value="both_unsent"' + (defaultMode === 'both_unsent' ? ' selected' : '') + '>📨 Cả Đã duyệt &amp; Từ chối (Chưa gửi mail)</option>' +
          '</select>' +
        '</div>' +
        '<div>' +
          '<label class="block font-extrabold text-slate-800 mb-1">2. Phạm vi Tiểu trại:</label>' +
          '<select id="selPrMailCamp" onchange="refreshPortraitReviewMailPreviewList()" class="w-full border border-stone-300 rounded-xl px-3 py-2 bg-white font-bold text-slate-800">' +
            campOptionsHtml +
          '</select>' +
        '</div>' +
      '</div>' +

      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">' +
        '<div>' +
          '<label class="block font-bold text-slate-700 mb-1">Link Cổng thông tin trong nút bấm Email:</label>' +
          '<input type="url" id="inpPrMailPortalUrl" value="' + esc(getDefaultPortalUrlForMail_()) + '" class="w-full border border-stone-300 rounded-xl px-3 py-1.5 bg-white font-semibold text-blue-800">' +
        '</div>' +
        '<div>' +
          '<label class="block font-bold text-slate-700 mb-1">Lời nhắn chung thêm (tùy chọn):</label>' +
          '<input type="text" id="inpPrMailCustomNote" placeholder="VD: Đề nghị hoàn tất cập nhật ảnh trước 20g00 tối nay..." class="w-full border border-stone-300 rounded-xl px-3 py-1.5 bg-white">' +
        '</div>' +
      '</div>' +

      '<div class="border border-stone-200 rounded-xl overflow-hidden">' +
        '<div id="prMailPreviewHeader" class="px-3 py-2 bg-stone-100 border-b border-stone-200 font-extrabold text-slate-800 flex items-center justify-between gap-2 flex-wrap"></div>' +
        '<div id="prMailPreviewListBox" class="max-h-60 overflow-y-auto divide-y divide-stone-100 bg-white"></div>' +
      '</div>' +
    '</div>',
    '<button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-slate-800 text-xs font-bold">Đóng</button>' +
    '<button type="button" id="btnConfirmSendPrMailBatch" onclick="submitPortraitReviewMailBatch()" class="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5">📧 Phát hành Email thông báo</button>'
  );
  refreshPortraitReviewMailPreviewList();
}
window.openPortraitReviewMailModal = openPortraitReviewMailModal;

function refreshPortraitReviewMailPreviewList() {
  var modeEl = document.getElementById('selPrMailMode');
  var campEl = document.getElementById('selPrMailCamp');
  var hdrEl = document.getElementById('prMailPreviewHeader');
  var boxEl = document.getElementById('prMailPreviewListBox');
  var btnSend = document.getElementById('btnConfirmSendPrMailBatch');
  if (!modeEl || !campEl || !hdrEl || !boxEl) return;

  var mode = modeEl.value;
  var campVal = campEl.value;
  if (campVal === '__NONE__') {
    hdrEl.innerHTML = '<span>Danh sách nhận thông báo (0)</span>';
    boxEl.innerHTML = '<div class="p-4 text-center text-stone-400">Tài khoản chưa được gán Tiểu trại phụ trách.</div>';
    if (btnSend) btnSend.disabled = true;
    return;
  }

  var list = getCandidatesForPortraitReviewMail_(mode, campVal);
  hdrEl.innerHTML =
    '<span>Danh sách Trại sinh nhận Email: <b class="text-red-700">' + list.length + '</b> hồ sơ</span>' +
    '<span class="text-[11px] font-semibold text-stone-500">Có thể nhập bổ sung Gmail ngay tại dòng còn thiếu</span>';

  if (btnSend) {
    btnSend.disabled = list.length === 0;
    btnSend.innerText = list.length > 0 ? ('📧 Gửi Email cho ' + list.length + ' Trại sinh') : 'Không có hồ sơ cần gửi';
  }

  if (!list.length) {
    boxEl.innerHTML = '<div class="p-5 text-center text-stone-400">Không có hồ sơ nào trong nhóm lọc này (hoặc tất cả đã được gửi mail). Hãy đổi nhóm kết quả ở mục số 1 nếu muốn gửi lại.</div>';
    return;
  }

  boxEl.innerHTML = list.slice(0, 120).map(function (r, i) {
    var ap = getPortraitApprovalInfo_(r, DB);
    var szInf = getCamperPortraitSizeInfo_(r, DB);
    var em = resolveCamperEmailForPortraitMail_(r);
    var isRej = ap.status === 'Yêu cầu tải lại';
    var mkKey = normMssvClient(r.MSSV).toLowerCase() || String(r.MSSV || '').trim().toLowerCase();
    return '<div class="px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-stone-50">' +
      '<div class="space-y-0.5 min-w-0">' +
        '<div class="flex items-center gap-1.5 flex-wrap">' +
          '<span class="text-stone-400 font-bold">' + (i + 1) + '.</span>' +
          '<span class="px-1.5 py-0.5 rounded bg-red-700 text-white text-[10px] font-extrabold">' + esc(r.MaTrai) + '</span>' +
          '<span class="font-extrabold text-slate-900">' + esc(r.HoTen) + '</span>' +
          '<span class="text-stone-500 font-semibold">(' + esc(r.MSSV) + ')</span>' +
          (szInf.label ? ('<span class="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-bold">' + esc(szInf.label) + '</span>') : '') +
          (isRej
            ? '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold">✕ Từ chối - Đề nghị tải lại</span>'
            : '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">✓ Đã duyệt</span>') +
        '</div>' +
        (isRej && ap.note ? ('<div class="text-[11px] text-rose-700 font-semibold truncate">Lý do: ' + esc(ap.note) + '</div>') : '') +
      '</div>' +
      '<div class="shrink-0 w-full sm:w-56">' +
        '<input type="email" data-pr-mail-override="' + esc(mkKey) + '" value="' + esc(em) + '" placeholder="Nhập bổ sung Gmail..." class="w-full border ' + (em ? 'border-stone-200 bg-stone-50/70' : 'border-amber-400 bg-amber-50') + ' rounded-lg px-2.5 py-1 text-[11.5px] font-semibold text-slate-800">' +
      '</div>' +
    '</div>';
  }).join('') + (list.length > 120 ? ('<div class="p-2 text-center text-[11px] text-stone-500 bg-stone-50">... và ' + (list.length - 120) + ' hồ sơ khác sẽ được gửi cùng đợt.</div>') : '');
}
window.refreshPortraitReviewMailPreviewList = refreshPortraitReviewMailPreviewList;

function submitPortraitReviewMailBatch() {
  var modeEl = document.getElementById('selPrMailMode');
  var campEl = document.getElementById('selPrMailCamp');
  var urlEl = document.getElementById('inpPrMailPortalUrl');
  var noteEl = document.getElementById('inpPrMailCustomNote');
  var btnSend = document.getElementById('btnConfirmSendPrMailBatch');
  if (!modeEl || !campEl) return;

  var mode = modeEl.value;
  var campVal = campEl.value;
  var portalUrl = String(urlEl ? urlEl.value : '').trim() || getDefaultPortalUrlForMail_();
  var customNote = String(noteEl ? noteEl.value : '').trim();

  var overrides = {};
  var inputs = document.querySelectorAll('[data-pr-mail-override]');
  Array.prototype.forEach.call(inputs, function (inp) {
    var k = String(inp.getAttribute('data-pr-mail-override') || '').trim().toLowerCase();
    var v = String(inp.value || '').trim().toLowerCase();
    if (k && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      overrides[k] = v;
    }
  });

  if (!isGasRuntime()) {
    closeModal();
    showToast('✓ [Chế độ Demo] Đã mô phỏng gửi hàng loạt Email thông báo kết quả duyệt ảnh thẻ!');
    return;
  }

  if (btnSend) {
    btnSend.disabled = true;
    btnSend.innerText = '⏳ Đang gửi Email thông báo...';
  }

  google.script.run.withSuccessHandler(function (res) {
    if (!res || res.success === false) {
      if (btnSend) {
        btnSend.disabled = false;
        btnSend.innerText = '📧 Phát hành Email thông báo';
      }
      showToast((res && res.message) || 'Không thể gửi email kết quả duyệt ảnh!', 'error');
      return;
    }
    closeModal();
    if (res.fastDelta) {
      mergeFastPortraitReviewDeltaFromServer_(res, null);
    } else if (res.db) {
      applyLoadedGasDb(res);
      renderCurrentAndGlobal();
    }
    showToast(res.message || '✓ Đã gửi email thông báo kết quả duyệt ảnh thẻ!');
  }).withFailureHandler(function (err) {
    if (btnSend) {
      btnSend.disabled = false;
      btnSend.innerText = '📧 Phát hành Email thông báo';
    }
    showToast('Lỗi kết nối máy chủ khi gửi email: ' + (err && err.message ? err.message : err), 'error');
  }).sendPortraitReviewEmailsGas(JSON.stringify({
    fastDelta: true,
    filterMode: mode,
    campFilter: campVal,
    emailOverrides: overrides,
    customNote: customNote,
    webAppUrl: portalUrl,
    forceResend: (mode === 'rejected_all' || mode === 'approved_all'),
    _userCtx: buildClientUserContext()
  }));
}
window.submitPortraitReviewMailBatch = submitPortraitReviewMailBatch;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootApp);
} else {
  bootApp();
}
