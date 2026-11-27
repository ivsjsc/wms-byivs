import { ArrowLeft, Globe, Mail, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Privacy() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src="/icons/icon-128.png"
              alt="WMS by IVS"
              className="h-8 w-8 rounded-lg object-contain"
            />
            <span className="text-base font-bold tracking-tight">WMS by IVS</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="#vi"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-secondary px-3 text-xs font-semibold text-foreground hover:border-primary hover:text-primary transition-colors"
            >
              <Globe className="h-3.5 w-3.5" />
              Tiếng Việt
            </a>
            <a
              href="#en"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-secondary px-3 text-xs font-semibold text-foreground hover:border-primary hover:text-primary transition-colors"
            >
              <Globe className="h-3.5 w-3.5" />
              English
            </a>
            <Link
              to="/login"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-95 transition-opacity"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Đăng nhập / Sign in
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-7 sm:px-6 sm:py-10">
        <section className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="absolute inset-x-0 top-0 h-1 bg-primary" aria-hidden="true" />
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-1 h-6 w-6 shrink-0 text-primary" />
            <div>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                Chính sách quyền riêng tư / Privacy Policy
              </h1>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Tài liệu công khai mô tả cách ứng dụng <strong>WMS by IVS</strong> thu thập, sử dụng,
                bảo vệ và xóa dữ liệu người dùng. / Public disclosure describing how{' '}
                <strong>WMS by IVS</strong> collects, uses, protects, and deletes user data.
              </p>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-border pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-muted-foreground">Ứng dụng / Application</dt>
              <dd className="font-semibold">WMS by IVS (com.ivs.wms)</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Đơn vị phát triển / Developer</dt>
              <dd className="font-semibold">IVS JSC</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Email hỗ trợ / Support Email</dt>
              <dd className="font-semibold">
                <a href="mailto:n.bi2993@gmail.com" className="text-primary hover:underline">
                  n.bi2993@gmail.com
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Cập nhật / Last Updated</dt>
              <dd className="font-semibold">2026-11-27</dd>
            </div>
          </dl>
        </section>

        {/* Vietnamese Section */}
        <article
          id="vi"
          lang="vi"
          className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4 text-sm leading-relaxed"
        >
          <span className="inline-block rounded-full bg-accent px-3 py-1 text-xs font-bold tracking-wide text-accent-foreground">
            TIẾNG VIỆT
          </span>
          <h2 className="text-lg font-bold">Chính sách quyền riêng tư — WMS by IVS</h2>
          <p>
            <strong>WMS by IVS</strong> là hệ thống quản lý kho và phân phối doanh nghiệp được phát
            triển và vận hành bởi <strong>IVS JSC</strong> (website chính thức:{' '}
            <a href="https://wms-byivs.web.app" className="text-primary hover:underline">
              https://wms-byivs.web.app
            </a>
            ). Chúng tôi tôn trọng quyền riêng tư của bạn và cam kết bảo vệ dữ liệu tài khoản cũng như
            dữ liệu vận hành kho của tổ chức.
          </p>

          <div className="space-y-2">
            <h3 className="text-base font-semibold">1. Dữ liệu chúng tôi thu thập và mục đích sử dụng</h3>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Thông tin tài khoản &amp; xác thực:</strong> Địa chỉ email, tên hiển thị, tên
                đăng nhập nội bộ, mã tổ chức (Organization ID) và mã định danh người dùng Firebase
                Authentication (UID) — dùng để đăng nhập, quản lý tài khoản, xác định tổ chức làm việc
                và phân quyền truy cập theo vai trò (RBAC).
              </li>
              <li>
                <strong>Dữ liệu vận hành kho &amp; nghiệp vụ doanh nghiệp:</strong> Danh mục hàng hóa
                (SKU, đơn vị, giá), số dư tồn kho, sổ cái nhập/xuất kho, kiểm kê, ký gửi cửa hàng,
                đối soát tuần, đơn hàng thương mại, thông tin đối tác (nhà cung cấp, khách hàng, đơn vị
                vận chuyển) và nhật ký thao tác do người dùng thuộc tổ chức tạo ra để phục vụ quản lý
                kho và kế toán nội bộ.
              </li>
              <li>
                <strong>Dữ liệu kỹ thuật &amp; hoạt động trong ứng dụng:</strong> Thông tin chẩn đoán
                lỗi cơ bản và mã định danh phiên/thiết bị cần thiết cho cơ chế xác thực Firebase
                Authentication, đồng bộ dữ liệu Cloud Firestore và lưu trữ ngoại tuyến (offline cache).
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="text-base font-semibold">
              2. Bảo mật dữ liệu &amp; Hạ tầng lưu trữ (Google Firebase)
            </h3>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Mã hóa khi truyền tải:</strong> Toàn bộ dữ liệu trao đổi giữa ứng dụng (Web và
                Android) với máy chủ được mã hóa qua giao thức bảo mật <strong>HTTPS / TLS</strong>.
              </li>
              <li>
                <strong>Lưu trữ và cô lập đa tổ chức:</strong> Dữ liệu được lưu trữ trên hạ tầng đám
                mây Google Firebase (Firebase Authentication và Cloud Firestore) với cơ chế kiểm soát
                truy cập chặt chẽ theo từng tổ chức (Firestore Security Rules &amp; RBAC), đảm bảo tổ
                chức này không thể truy cập dữ liệu của tổ chức khác.
              </li>
              <li>
                <strong>Không quảng cáo &amp; không bán dữ liệu:</strong> WMS by IVS không chứa quảng
                cáo, không tích hợp SDK quảng cáo và{' '}
                <strong>
                  không bán hoặc chia sẻ dữ liệu cá nhân hay dữ liệu kho hàng cho bên thứ ba
                </strong>{' '}
                vì mục đích tiếp thị. Dữ liệu chỉ được xử lý thông qua Google Firebase với tư cách là
                hạ tầng kỹ thuật để vận hành ứng dụng.
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="text-base font-semibold">
              3. Lưu giữ dữ liệu &amp; Cách yêu cầu xóa tài khoản / dữ liệu
            </h3>
            <p>
              Dữ liệu tài khoản và dữ liệu vận hành được lưu giữ trong suốt thời gian tổ chức hoặc
              người dùng còn sử dụng dịch vụ.
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Tự quản lý trong ứng dụng:</strong> Chủ sở hữu tổ chức (Owner) có thể xuất sao
                lưu và thực hiện xóa toàn bộ tổ chức ngay trong mục <em>Quản trị</em> của ứng dụng.
                Thành viên tài khoản phụ có thể yêu cầu quản trị viên tổ chức vô hiệu hóa hoặc xóa
                quyền truy cập.
              </li>
              <li>
                <strong>Gửi yêu cầu xóa dữ liệu qua email:</strong> Bất kỳ người dùng nào cũng có thể
                yêu cầu xóa toàn bộ tài khoản và dữ liệu cá nhân bằng cách gửi email tới{' '}
                <a
                  href="mailto:n.bi2993@gmail.com?subject=Yeu%20cau%20xoa%20tai%20khoan%20-%20WMS%20by%20IVS"
                  className="font-semibold text-primary hover:underline"
                >
                  n.bi2993@gmail.com
                </a>{' '}
                với tiêu đề <code>"Yêu cầu xóa tài khoản / dữ liệu - WMS by IVS"</code> từ địa chỉ email
                đã đăng ký (hoặc cung cấp email tài khoản và Mã tổ chức).
              </li>
            </ul>
            <div className="rounded-lg border-l-4 border-primary bg-secondary px-4 py-3 text-sm">
              <strong>Phạm vi và thời gian xử lý yêu cầu xóa:</strong> Sau khi xác minh quyền sở hữu
              tài khoản, IVS JSC sẽ xóa tài khoản Firebase Authentication, hồ sơ người dùng, bản ghi
              thành viên tổ chức và (đối với yêu cầu từ Chủ sở hữu tổ chức) dữ liệu tổ chức liên quan
              trong vòng <strong>7–14 ngày làm việc</strong> (tối đa không quá{' '}
              <strong>30 ngày</strong>).
            </div>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-base font-semibold">
              4. Đối tượng sử dụng &amp; Quyền riêng tư trẻ em
            </h3>
            <p>
              WMS by IVS là phần mềm quản lý kho dành cho doanh nghiệp và nhân sự từ{' '}
              <strong>18 tuổi trở lên</strong>. Ứng dụng không hướng đến trẻ em và không cố ý thu thập
              thông tin cá nhân của người dưới 18 tuổi.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-base font-semibold">5. Cập nhật chính sách &amp; Thông tin liên hệ</h3>
            <p>
              Mọi câu hỏi về quyền riêng tư hoặc yêu cầu hỗ trợ, vui lòng liên hệ IVS JSC qua email{' '}
              <a
                href="mailto:n.bi2993@gmail.com"
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                <Mail className="h-3.5 w-3.5" />
                n.bi2993@gmail.com
              </a>
              .
            </p>
          </div>
        </article>

        {/* English Section */}
        <article
          id="en"
          lang="en"
          className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4 text-sm leading-relaxed"
        >
          <span className="inline-block rounded-full bg-accent px-3 py-1 text-xs font-bold tracking-wide text-accent-foreground">
            ENGLISH
          </span>
          <h2 className="text-lg font-bold">Privacy Policy — WMS by IVS</h2>
          <p>
            <strong>WMS by IVS</strong> is an enterprise warehouse and distribution management
            application developed and operated by <strong>IVS JSC</strong> (official web app:{' '}
            <a href="https://wms-byivs.web.app" className="text-primary hover:underline">
              https://wms-byivs.web.app
            </a>
            ). We respect your privacy and are committed to protecting your account information and
            warehouse operational data.
          </p>

          <div className="space-y-2">
            <h3 className="text-base font-semibold">1. Information We Collect and Purpose</h3>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Account &amp; Authentication Data:</strong> Email address, display name,
                internal username, Organization ID, and Firebase Authentication User ID (UID) —
                collected solely for user sign-in, account management, organization scoping, and
                role-based access control (RBAC).
              </li>
              <li>
                <strong>Warehouse &amp; Business Operational Data:</strong> Product catalogs (SKUs,
                units, pricing), inventory balances, stock ledger entries (inbound, outbound,
                stocktake, consignment, weekly reconciliation), commercial orders, partner/store
                records (suppliers, customers, carriers), and audit logs created by authorized
                organization members for internal inventory and accounting operations.
              </li>
              <li>
                <strong>Technical &amp; App Activity Data:</strong> Basic error diagnostics and
                session/device identifiers required by Firebase Authentication and Cloud Firestore for
                synchronization and offline support.
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="text-base font-semibold">
              2. Data Security &amp; Infrastructure (Google Firebase)
            </h3>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Encryption in Transit:</strong> All data transmitted between the WMS by IVS
                client (Web and Android) and backend services is encrypted in transit via{' '}
                <strong>HTTPS / TLS</strong>.
              </li>
              <li>
                <strong>Secure Cloud Storage &amp; Tenant Isolation:</strong> Data is stored on Google
                Firebase (Firebase Authentication and Cloud Firestore) with strict multi-tenant
                isolation enforced through Firestore Security Rules and RBAC so organizations cannot
                access each other&apos;s data.
              </li>
              <li>
                <strong>No Ads &amp; No Third-Party Data Sharing:</strong> WMS by IVS contains no
                advertising, uses no ad SDKs, and{' '}
                <strong>
                  does not sell or share personal or warehouse data with third parties
                </strong>{' '}
                for marketing purposes. Data is processed solely by Google Firebase as our cloud
                infrastructure sub-processor to deliver app functionality.
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="text-base font-semibold">
              3. Data Retention &amp; Account / Data Deletion Requests
            </h3>
            <p>
              We retain account and operational data only for as long as your organization or user
              account remains active.
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>In-App Controls:</strong> Organization owners can export backups and delete
                their organization data directly from the <em>Admin</em> section inside the app.
                Sub-account users may request removal through their organization administrator.
              </li>
              <li>
                <strong>Email Deletion Request:</strong> Any user can request full deletion of their
                account and personal data by emailing{' '}
                <a
                  href="mailto:n.bi2993@gmail.com?subject=Account%20%2F%20Data%20Deletion%20Request%20-%20WMS%20by%20IVS"
                  className="font-semibold text-primary hover:underline"
                >
                  n.bi2993@gmail.com
                </a>{' '}
                with the subject <code>"Account / Data Deletion Request - WMS by IVS"</code> from
                their registered email address (or by providing their account email and Organization
                ID).
              </li>
            </ul>
            <div className="rounded-lg border-l-4 border-primary bg-secondary px-4 py-3 text-sm">
              <strong>Deletion Scope &amp; Timeline:</strong> After verifying account ownership, IVS
              JSC will permanently delete your Firebase Authentication account, user profile,
              organization membership records, and—when requested by an organization owner—associated
              organization data within <strong>7–14 business days</strong> (and no longer than{' '}
              <strong>30 days</strong>).
            </div>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-base font-semibold">
              4. Target Audience &amp; Children&apos;s Privacy
            </h3>
            <p>
              WMS by IVS is a business warehouse management tool intended for users aged{' '}
              <strong>18 and older</strong>. We do not knowingly collect personal information from
              children under 18.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-base font-semibold">5. Changes &amp; Contact Information</h3>
            <p>
              For any privacy questions or data requests, please contact IVS JSC at{' '}
              <a
                href="mailto:n.bi2993@gmail.com"
                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                <Mail className="h-3.5 w-3.5" />
                n.bi2993@gmail.com
              </a>
              .
            </p>
          </div>
        </article>

        <footer className="text-center text-xs text-muted-foreground">
          &copy; 2026 IVS JSC — WMS by IVS. All rights reserved.
        </footer>
      </main>
    </div>
  );
}
