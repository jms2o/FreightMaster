CREATE TABLE IF NOT EXISTS drivers (
 id VARCHAR(30) PRIMARY KEY, name VARCHAR(100) NOT NULL, salt VARCHAR(64) NOT NULL,
 pin_hash VARCHAR(64) NOT NULL, active TINYINT NOT NULL DEFAULT 1, created_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS driver_sessions (
 token_hash CHAR(64) PRIMARY KEY, driver_id VARCHAR(30) NOT NULL, expires_at BIGINT NOT NULL,
 INDEX driver_session_owner (driver_id), INDEX driver_session_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS admin_sessions (
 token_hash CHAR(64) PRIMARY KEY, credential_version CHAR(64) NOT NULL, expires_at BIGINT NOT NULL,
 INDEX admin_session_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS admin_users (
 id CHAR(36) PRIMARY KEY, name VARCHAR(100) NOT NULL,
 username VARCHAR(50) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 password_hash VARCHAR(255) NOT NULL, active TINYINT NOT NULL DEFAULT 1,
 created_at VARCHAR(40) NOT NULL,
 UNIQUE KEY admin_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS admin_user_sessions (
 token_hash CHAR(64) PRIMARY KEY, admin_user_id CHAR(36) NOT NULL,
 credential_version CHAR(64) NOT NULL, expires_at BIGINT NOT NULL,
 INDEX admin_user_session_owner (admin_user_id), INDEX admin_user_session_expiry (expires_at),
 CONSTRAINT admin_session_user FOREIGN KEY (admin_user_id) REFERENCES admin_users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS login_attempts (
 `key` VARCHAR(191) PRIMARY KEY, `count` INT NOT NULL, `until` BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS quotes (
 id CHAR(36) PRIMARY KEY, company VARCHAR(500) NOT NULL, contact VARCHAR(500) NOT NULL,
 origin VARCHAR(500) NOT NULL, destination VARCHAR(500) NOT NULL, cargo TEXT NOT NULL, created_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS itinerary_stops (
 id CHAR(36) PRIMARY KEY, driver_id VARCHAR(30) NOT NULL, `date` CHAR(10) NOT NULL, `sequence` INT NOT NULL,
 operation VARCHAR(30) NOT NULL, location VARCHAR(500) NOT NULL, planned_time VARCHAR(5) NOT NULL DEFAULT '',
 reference VARCHAR(100) NOT NULL DEFAULT '', instructions TEXT NOT NULL, requirements TEXT NOT NULL,
 active TINYINT NOT NULL DEFAULT 1, INDEX itinerary_driver_date (driver_id, `date`, active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS company_settings (
 `key` VARCHAR(100) PRIMARY KEY, value TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS driver_applications (
 id CHAR(36) PRIMARY KEY, name VARCHAR(100) NOT NULL, email VARCHAR(254) NOT NULL,
 phone VARCHAR(40) NOT NULL, company VARCHAR(150) NOT NULL DEFAULT '',
 status VARCHAR(20) NOT NULL DEFAULT 'new', consented_at VARCHAR(40) NOT NULL,
 created_at VARCHAR(40) NOT NULL, updated_at VARCHAR(40) NOT NULL,
 tracking_number VARCHAR(40) NULL, UNIQUE KEY application_tracking_number(tracking_number),
 INDEX application_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS driver_application_status_history (
 id CHAR(36) PRIMARY KEY, application_id CHAR(36) NOT NULL,
 from_status VARCHAR(20) NULL, to_status VARCHAR(20) NOT NULL,
 actor_kind VARCHAR(20) NOT NULL, admin_user_id CHAR(36) NULL,
 created_at VARCHAR(40) NOT NULL,
 INDEX status_history_application(application_id,created_at),
 CONSTRAINT status_history_owner FOREIGN KEY(application_id) REFERENCES driver_applications(id),
 CONSTRAINT status_history_admin FOREIGN KEY(admin_user_id) REFERENCES admin_users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS driver_application_documents (
 id CHAR(36) PRIMARY KEY, application_id CHAR(36) NOT NULL, kind VARCHAR(30) NOT NULL,
 filename VARCHAR(100) NOT NULL, mime_type VARCHAR(50) NOT NULL, byte_size INT UNSIGNED NOT NULL,
 content MEDIUMBLOB NOT NULL, created_at VARCHAR(40) NOT NULL,
 UNIQUE KEY application_document_kind (application_id,kind),
 CONSTRAINT document_application_owner FOREIGN KEY (application_id) REFERENCES driver_applications(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS driver_document_versions (
 id CHAR(36) PRIMARY KEY, driver_id VARCHAR(30) NOT NULL, kind VARCHAR(30) NOT NULL,
 company_id VARCHAR(40) NOT NULL DEFAULT '', filename VARCHAR(100) NOT NULL, mime_type VARCHAR(50) NOT NULL,
 byte_size INT UNSIGNED NOT NULL, content MEDIUMBLOB NOT NULL, valid_until DATE NOT NULL,
 created_at VARCHAR(40) NOT NULL, INDEX driver_versions_lookup(driver_id,kind,company_id,valid_until),
 CONSTRAINT version_driver FOREIGN KEY(driver_id) REFERENCES drivers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS driver_application_document_versions (
 application_id CHAR(36) NOT NULL, document_id CHAR(36) NOT NULL, version_id CHAR(36) NOT NULL,
 consented_at VARCHAR(40) NOT NULL, PRIMARY KEY(application_id,document_id),
 CONSTRAINT reuse_application FOREIGN KEY(application_id) REFERENCES driver_applications(id),
 CONSTRAINT reuse_document FOREIGN KEY(document_id) REFERENCES driver_application_documents(id),
 CONSTRAINT reuse_version FOREIGN KEY(version_id) REFERENCES driver_document_versions(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS companies (
 id VARCHAR(40) PRIMARY KEY, name VARCHAR(120) NOT NULL, dispatch_phone VARCHAR(40) NOT NULL DEFAULT '',
 dispatch_email VARCHAR(254) NOT NULL DEFAULT '', created_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
INSERT IGNORE INTO companies(id,name,created_at) VALUES ('fm-logistics','FM Logistics Corp',UTC_TIMESTAMP()),('freight-master','Freight Master',UTC_TIMESTAMP());
CREATE TABLE IF NOT EXISTS company_insurance_settings (
 company_id VARCHAR(40) PRIMARY KEY, certificate_holder VARCHAR(200) NOT NULL DEFAULT '',
 certificate_address VARCHAR(500) NOT NULL DEFAULT '', applications_enabled TINYINT NOT NULL DEFAULT 0,
 CONSTRAINT insurance_company FOREIGN KEY(company_id) REFERENCES companies(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
INSERT IGNORE INTO company_insurance_settings(company_id,certificate_holder,certificate_address,applications_enabled)
 VALUES ('freight-master','FREIGHTMASTER USA','950 Houston Northcutt Blvd, Mount Pleasant, SC 29464',1),('fm-logistics','','',0);
CREATE TABLE IF NOT EXISTS admin_company_permissions (
 admin_user_id CHAR(36) NOT NULL, company_id VARCHAR(40) NOT NULL,
 can_create TINYINT NOT NULL DEFAULT 0, can_edit TINYINT NOT NULL DEFAULT 0,
 can_publish TINYINT NOT NULL DEFAULT 0, can_edit_rate TINYINT NOT NULL DEFAULT 0,
 can_archive TINYINT NOT NULL DEFAULT 0, can_view_applications TINYINT NOT NULL DEFAULT 0,
 can_review_applications TINYINT NOT NULL DEFAULT 0, can_download_documents TINYINT NOT NULL DEFAULT 0,
 PRIMARY KEY(admin_user_id,company_id),
 CONSTRAINT admin_company_user FOREIGN KEY(admin_user_id) REFERENCES admin_users(id),
 CONSTRAINT admin_company_company FOREIGN KEY(company_id) REFERENCES companies(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS admin_module_permissions (
 admin_user_id CHAR(36) NOT NULL, company_id VARCHAR(40) NOT NULL,
 module_name VARCHAR(30) NOT NULL, can_view TINYINT NOT NULL DEFAULT 0,
 can_manage TINYINT NOT NULL DEFAULT 0,
 PRIMARY KEY(admin_user_id,company_id,module_name),
 CONSTRAINT module_permission_user FOREIGN KEY(admin_user_id) REFERENCES admin_users(id),
 CONSTRAINT module_permission_company FOREIGN KEY(company_id) REFERENCES companies(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS promotions (
 id CHAR(36) PRIMARY KEY, company_id VARCHAR(40) NOT NULL, slug VARCHAR(180) NOT NULL,
 kind VARCHAR(32) NOT NULL, template VARCHAR(32) NOT NULL, title_es VARCHAR(180) NOT NULL,
 title_en VARCHAR(180) NOT NULL, description_es TEXT NOT NULL, description_en TEXT NOT NULL,
 origin VARCHAR(180) NOT NULL DEFAULT '', destination VARCHAR(180) NOT NULL DEFAULT '',
 origins_json TEXT NOT NULL, equipment VARCHAR(120) NOT NULL DEFAULT '', cargo VARCHAR(180) NOT NULL DEFAULT '',
 frequency VARCHAR(120) NOT NULL DEFAULT '', starts_on VARCHAR(10) NOT NULL DEFAULT '', ends_on VARCHAR(10) NOT NULL DEFAULT '',
 rate_amount DECIMAL(12,2) NULL, rate_currency VARCHAR(3) NOT NULL DEFAULT 'USD', rate_unit VARCHAR(40) NOT NULL DEFAULT '',
 dispatch_phone VARCHAR(40) NOT NULL DEFAULT '', dispatch_email VARCHAR(254) NOT NULL DEFAULT '', contact_extra TEXT NOT NULL,
 accepts_applications TINYINT NOT NULL DEFAULT 0, status VARCHAR(20) NOT NULL DEFAULT 'draft', featured TINYINT NOT NULL DEFAULT 0,
 image_id CHAR(36) NULL, created_by CHAR(36) NULL, updated_by CHAR(36) NULL,
 created_at VARCHAR(40) NOT NULL, updated_at VARCHAR(40) NOT NULL,
 deleted_at VARCHAR(40) NULL, deleted_by CHAR(36) NULL,
 UNIQUE KEY promotion_slug(slug), INDEX promotion_public(company_id,status,starts_on,ends_on,featured),
 CONSTRAINT promotion_company FOREIGN KEY(company_id) REFERENCES companies(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS promotion_media (
 id CHAR(36) PRIMARY KEY, promotion_id CHAR(36) NOT NULL, filename VARCHAR(120) NOT NULL,
 mime_type VARCHAR(50) NOT NULL, byte_size INT UNSIGNED NOT NULL, content MEDIUMBLOB NOT NULL, created_at VARCHAR(40) NOT NULL,
 INDEX promotion_media_owner(promotion_id), CONSTRAINT media_promotion FOREIGN KEY(promotion_id) REFERENCES promotions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS promotion_audit (
 id CHAR(36) PRIMARY KEY, user_id CHAR(36) NULL, company_id VARCHAR(40) NOT NULL, promotion_id CHAR(36) NOT NULL,
 action VARCHAR(40) NOT NULL, changes_json TEXT NOT NULL, created_at VARCHAR(40) NOT NULL,
 INDEX promotion_audit_item(promotion_id,created_at), CONSTRAINT audit_company FOREIGN KEY(company_id) REFERENCES companies(id),
 CONSTRAINT audit_promotion FOREIGN KEY(promotion_id) REFERENCES promotions(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS promotion_delete_challenges (
 id CHAR(36) PRIMARY KEY, promotion_id CHAR(36) NOT NULL, session_hash CHAR(64) NOT NULL,
 pin_digest CHAR(64) NOT NULL, attempts TINYINT NOT NULL DEFAULT 0,
 expires_at BIGINT NOT NULL, used_at VARCHAR(40) NULL, created_at VARCHAR(40) NOT NULL,
 INDEX delete_challenge_lookup(promotion_id,session_hash,expires_at),
 CONSTRAINT delete_challenge_promotion FOREIGN KEY(promotion_id) REFERENCES promotions(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
