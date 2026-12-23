"""Constants for the ev_charging integration."""

DOMAIN = "ev_charging"

# Version of the hub config entry written by the config flow.
CONFIG_ENTRY_VERSION = 9
CONFIG_ENTRY_MINOR_VERSION = 1

# Brand name, used as the config entry title. Brand names are not translated.
TITLE = "EV Charging"

STORE_KEY_RUNTIME = "ev_charging.runtime"
STORE_KEY_EFFICIENCY = "ev_charging.efficiency"
STORE_KEY_JOURNAL = "ev_charging.journal"
STORE_KEY_API = "ev_charging.api"


def store_key_sessions(year: int) -> str:
    """Return the store key holding the sessions of a given year."""
    return f"ev_charging.sessions_{year}"


# Hub config entry data keys. These hold the highest sequence number ever
# assigned to a subentry of that type, so an id is never handed out twice,
# even after the subentry that held it was removed.
CONF_WALLBOX_SEQUENCE = "wallbox_seq"
CONF_VEHICLE_SEQUENCE = "vehicle_seq"
# Switch of the backup tab. Kept in the hub entry data beside the sequence
# numbers; it is not a hub setting and never part of an export file.
CONF_DATA_TRANSFER_ENABLED = "data_transfer_enabled"

# Settings of the charging sessions API, kept in the hub entry data. They
# belong to this instance and are never part of an export file.
CONF_API_ENABLED = "api_enabled"
CONF_API_ALLOWED_USERS = "api_allowed_users"
CONF_API_INCLUDE_ADDRESS = "api_include_address"
CONF_API_VEHICLES = "api_vehicles"
CONF_API_RETENTION_DAYS = "api_tombstone_retention_days"
API_SETTING_DEFAULTS = {
    CONF_API_ENABLED: False,
    CONF_API_ALLOWED_USERS: [],
    CONF_API_INCLUDE_ADDRESS: False,
    CONF_API_VEHICLES: [],
    CONF_API_RETENTION_DAYS: 0,
}

API_VERSION = 1
SERVICE_GET_CHARGING_SESSIONS = "get_charging_sessions"
SERVICE_GET_VEHICLES = "get_vehicles"
API_DEFAULT_LIMIT = 200
API_MAX_LIMIT = 500
API_STATE_DELIVERED = "delivered"
API_STATE_WITHDRAWN = "withdrawn"
API_STATE_DELETED = "deleted"

SUBENTRY_TYPE_WALLBOX = "wallbox"
SUBENTRY_TYPE_VEHICLE = "vehicle"

WALLBOX_ID_PREFIX = "wb"
VEHICLE_ID_PREFIX = "v"

CURRENT_TYPE_AC = "ac"
CURRENT_TYPE_DC = "dc"
CURRENT_TYPES = (CURRENT_TYPE_AC, CURRENT_TYPE_DC)

COST_MODE_STATIC = "static"
COST_MODE_DYNAMIC = "dynamic"
COST_MODES = (COST_MODE_DYNAMIC, COST_MODE_STATIC)

SOLAR_VALUATION_FEED_IN_TARIFF = "feed_in_tariff"
SOLAR_VALUATION_ZERO = "zero"
SOLAR_VALUATIONS = (
    SOLAR_VALUATION_FEED_IN_TARIFF,
    SOLAR_VALUATION_ZERO,
)

CARD_TYPE_RFID = "rfid"
CARD_TYPE_EMAID = "emaid"
CARD_TYPES = (CARD_TYPE_RFID, CARD_TYPE_EMAID)

# Normalized card uids that never count as an identification, regardless of
# how they were entered.
INVALID_CARD_UIDS = frozenset({"0", "UNKNOWN", "UNAVAILABLE"})

DEFAULT_POWER_THRESHOLD_KW = 0.5
DEFAULT_START_DEBOUNCE_S = 2
MIN_START_DEBOUNCE_S = 0
MAX_START_DEBOUNCE_S = 30
DEFAULT_IDENTIFICATION_WINDOW_S = 15
MIN_IDENTIFICATION_WINDOW_S = 0
MAX_IDENTIFICATION_WINDOW_S = 300

# Direct read of the wallbox (expert options of the wallbox subentry).
DEFAULT_DIRECT_READ_PORT = 502
MIN_DIRECT_READ_PORT = 1
MAX_DIRECT_READ_PORT = 65535
DEFAULT_DIRECT_READ_UNIT_ID = 255
MIN_DIRECT_READ_UNIT_ID = 0
MAX_DIRECT_READ_UNIT_ID = 255

# Global hub settings. Only the fields without an entity selector are
# handled here; the remaining fields are added once entity roles exist.
DEFAULT_UPDATE_INTERVAL_S = 30
MIN_UPDATE_INTERVAL_S = 15
MAX_UPDATE_INTERVAL_S = 300
DEFAULT_GEOCODING_ENABLED = True
DEFAULT_GEOCODING_URL = "https://nominatim.openstreetmap.org/reverse"
DEFAULT_ESTIMATE_UNCERTAIN_THRESHOLD_PCT = 5

# Notification settings of the hub entry.
DEFAULT_PERSISTENT_ENABLED = True
DEFAULT_PERSISTENT_ON_SESSION_END = True
DEFAULT_PERSISTENT_ON_ERROR = True
DEFAULT_NOTIFY_ON_SESSION_START = True
DEFAULT_NOTIFY_ON_SESSION_END = True
DEFAULT_NOTIFY_ON_EXTERNAL_START = True
DEFAULT_NOTIFY_ON_EXTERNAL_END = True
DEFAULT_NOTIFY_ON_ERROR = True
DEFAULT_NOTIFY_ON_FOLLOWUP = False
# Up to this many notification targets besides the persistent notifications.
MAX_NOTIFY_TARGETS = 2
# How a notification target is addressed: a notify entity through
# notify.send_message, or a classic notify service called by its own name.
NOTIFY_TARGET_ENTITY = "entity"
NOTIFY_TARGET_SERVICE = "service"
NOTIFY_TARGET_KINDS = (NOTIFY_TARGET_ENTITY, NOTIFY_TARGET_SERVICE)
NOTIFY_DOMAIN = "notify"
NOTIFY_SERVICE_SEND_MESSAGE = "send_message"
# Services of the notify domain that are never offered as a target.
NOTIFY_SERVICES_EXCLUDED = frozenset({NOTIFY_SERVICE_SEND_MESSAGE, "persistent_notification"})
# Persistent notifications rotate through this many ids, ev_charging_1 to ev_charging_5.
PERSISTENT_NOTIFICATION_SLOTS = 5
PERSISTENT_NOTIFICATION_ID_PREFIX = "ev_charging_"

# Where a reported charging error comes from.
PROBLEM_SOURCE_WALLBOX = "wallbox"
PROBLEM_SOURCE_VEHICLE = "vehicle"

# Fixed, not user-configurable. Not part of the wallbox subentry schema.
MIN_PAUSE_MIN = 15
IDENTIFICATION_MAX_AGE_MIN = 5
FINAL_VALUES_GRACE_S = 2
ERROR_DEBOUNCE_S = 5
SESSION_TIMEOUT_H = 12

# A vehicle at home that reports charging counts as the car at the wallbox
# when the wallbox session began, or its charging power rose or fell, at most
# this many seconds ago, unless both powers are known and differ by more than
# the larger of the absolute and the relative tolerance.
SAME_VEHICLE_WINDOW_S = 120
SAME_VEHICLE_POWER_TOLERANCE_RATIO = 0.25
SAME_VEHICLE_POWER_TOLERANCE_MIN_KW = 1.5

# A vehicle at home that reports charging begins its own session only after
# this many seconds, dated back to the report, unless the wallbox claimed it.
HOME_VEHICLE_START_DELAY_S = 90

# A vehicle that reports being away while the wallbox charges it is marked as a
# location conflict only once it has done so for this many seconds.
LOCATION_CONFLICT_DELAY_S = 90

# Geocoding. At most one request per this many seconds, serialized
# through one queue shared by every lookup.
GEOCODING_MIN_INTERVAL_S = 1.0
GEOCODING_TIMEOUT_S = 10

# Runtime behavior of the session capture.
POWER_TOLERANCE_FACTOR = 1.15
# A counter step is judged against at least this much elapsed time, so the
# quantization of a coarse counter cannot make a single tick look impossible.
MIN_PLAUSIBILITY_INTERVAL_S = 60
GRID_POWER_WINDOW_S = 60
# Energy of the first seconds of a charging phase is held back until this time
# has passed, then split with the measured share.
SHARE_SETTLING_TIME_S = 15
MAX_PHASES = 200
PERSIST_INTERVAL_S = 120
COUNTER_CHECK_INTERVAL_S = 60
LIVE_PUSH_INTERVAL_S = 1
# Relative deviation between the two energy counters above which a session is flagged.
COUNTER_DEVIATION_TOLERANCE = 0.05
# The mean charging power above which a session without a reported charge type
# is treated as DC.
DC_POWER_THRESHOLD_KW = 25

# Wallbox session states. Published as the state of the wallbox state
# sensor; completed is transient and never a resting state.
SESSION_STATE_IDLE = "idle"
SESSION_STATE_CANDIDATE = "candidate"
SESSION_STATE_CHARGING = "charging"
SESSION_STATE_PAUSED = "paused"
SESSION_STATE_ERROR = "error"
SESSION_STATE_AWAITING_FINAL = "awaiting_final"
SESSION_STATES = (
    SESSION_STATE_IDLE,
    SESSION_STATE_CANDIDATE,
    SESSION_STATE_CHARGING,
    SESSION_STATE_PAUSED,
    SESSION_STATE_ERROR,
    SESSION_STATE_AWAITING_FINAL,
)

# Values of the active vehicle sensor when no vehicle name applies.
ACTIVE_VEHICLE_NONE = "none"
ACTIVE_VEHICLE_GUEST = "guest"
ACTIVE_VEHICLE_UNRESOLVED = "unresolved"

# Energy counter selection.
COUNTER_TOTAL = "total"
COUNTER_SESSION = "session"

# Location values reported by a device tracker.
TRACKER_STATE_HOME = "home"
TRACKER_STATE_NOT_HOME = "not_home"

# Wallbox plug state classes. Whether the wallbox is plugged in
# and locked with the vehicle, as opposed to any other connector state.
PLUG_STATE_CONNECTED = "connected"
PLUG_STATE_NOT_CONNECTED = "not_connected"
PLUG_STATE_CLASSES = (PLUG_STATE_CONNECTED, PLUG_STATE_NOT_CONNECTED)

# error role classes, shared by the wallbox and vehicle error mapping.
ERROR_CLASS_OK = "ok"
ERROR_CLASS_ERROR = "error"
ERROR_CLASSES = (ERROR_CLASS_OK, ERROR_CLASS_ERROR)

# Vehicle charge state classes. Never evaluated two-valued.
CHARGE_STATE_CHARGING = "charging"
CHARGE_STATE_CONNECTED_IDLE = "connected_idle"
CHARGE_STATE_DISCONNECTED = "disconnected"
CHARGE_STATE_ERROR = "error"
CHARGE_STATE_CLASSES = (
    CHARGE_STATE_CHARGING,
    CHARGE_STATE_CONNECTED_IDLE,
    CHARGE_STATE_DISCONNECTED,
    CHARGE_STATE_ERROR,
)
# An unmapped charge state value falls back to this class.
CHARGE_STATE_DEFAULT = CHARGE_STATE_CONNECTED_IDLE

CHARGE_TYPE_UNKNOWN = "unknown"
CHARGE_TYPES = (*CURRENT_TYPES, CHARGE_TYPE_UNKNOWN)

CHARGE_TYPE_SOURCE_ENTITY = "entity"
CHARGE_TYPE_SOURCE_WALLBOX_CONFIG = "wallbox_config"
CHARGE_TYPE_SOURCE_HEURISTIC = "heuristic"
CHARGE_TYPE_SOURCE_MANUAL = "manual"
CHARGE_TYPE_SOURCES = (
    CHARGE_TYPE_SOURCE_ENTITY,
    CHARGE_TYPE_SOURCE_WALLBOX_CONFIG,
    CHARGE_TYPE_SOURCE_HEURISTIC,
    CHARGE_TYPE_SOURCE_MANUAL,
)

# Session identification sources.
IDENTIFICATION_SOURCE_RFID = "rfid"
IDENTIFICATION_SOURCE_EMAID = "emaid"
IDENTIFICATION_SOURCE_VEHICLE_API = "vehicle_api"
IDENTIFICATION_SOURCE_MANUAL = "manual"
IDENTIFICATION_SOURCE_UNRESOLVED = "unresolved"
IDENTIFICATION_SOURCES = (
    IDENTIFICATION_SOURCE_RFID,
    IDENTIFICATION_SOURCE_EMAID,
    IDENTIFICATION_SOURCE_VEHICLE_API,
    IDENTIFICATION_SOURCE_MANUAL,
    IDENTIFICATION_SOURCE_UNRESOLVED,
)

# Session location.
LOCATION_HOME = "home"
LOCATION_HOME_NO_WALLBOX = "home_no_wallbox"
LOCATION_EXTERNAL = "external"
LOCATIONS = (LOCATION_HOME, LOCATION_HOME_NO_WALLBOX, LOCATION_EXTERNAL)

# Session status.
SESSION_STATUS_COMPLETE = "complete"
SESSION_STATUS_FOLLOWUP_OPEN = "followup_open"
SESSION_STATUS_FLAGGED = "flagged"
SESSION_STATUSES = (SESSION_STATUS_COMPLETE, SESSION_STATUS_FOLLOWUP_OPEN, SESSION_STATUS_FLAGGED)

# Session store schema. Present from the first version so a future
# schema change has an async_migrate_func to extend rather than add.
STORAGE_VERSION_SESSIONS = 1
STORAGE_MINOR_VERSION_SESSIONS = 2
STORAGE_VERSION_RUNTIME = 1
STORAGE_MINOR_VERSION_RUNTIME = 1
STORAGE_VERSION_JOURNAL = 1
STORAGE_MINOR_VERSION_JOURNAL = 1
STORAGE_VERSION_API = 1
STORAGE_MINOR_VERSION_API = 1
STORAGE_VERSION_EFFICIENCY = 1
STORAGE_MINOR_VERSION_EFFICIENCY = 1

# Efficiency factor per vehicle and charge type: the median of proven energy
# over raw energy. With fewer data points the default factor applies.
EFFICIENCY_MIN_SAMPLES = 5
EFFICIENCY_DEFAULT_FACTOR = 1.0

# Journal of the events and decisions of the session capture. Entries are
# collected in memory and written at the persist interval and on unload.
# Older entries and those beyond the limit, oldest first, are dropped when
# the journal is loaded and once a day; the limit also holds while running.
JOURNAL_RETENTION_DAYS = 90
JOURNAL_MAX_ENTRIES = 20000
JOURNAL_PRUNE_INTERVAL_H = 24
# A card id appears in the journal shortened to this many trailing characters.
JOURNAL_CARD_DIGITS = 4
# Fields that never appear in a journal entry.
JOURNAL_EXCLUDED_FIELDS = frozenset({"vin", "card_label", "address", "latitude", "longitude"})

# Journal event types. Stable keys, never renamed.
# Lifecycle.
JOURNAL_INTEGRATION_SETUP = "integration_setup"
JOURNAL_INTEGRATION_UNLOAD = "integration_unload"
JOURNAL_SESSION_RESTORED = "session_restored"
JOURNAL_UNALLOCATED_ENERGY = "unallocated_energy"
# Session.
JOURNAL_CANDIDATE_CREATED = "candidate_created"
JOURNAL_CANDIDATE_DISCARDED = "candidate_discarded"
JOURNAL_SESSION_STARTED = "session_started"
JOURNAL_SESSION_STATE_CHANGED = "session_state_changed"
JOURNAL_PHASE_OPENED = "phase_opened"
JOURNAL_PHASE_CLOSED = "phase_closed"
JOURNAL_SESSION_ENDED = "session_ended"
JOURNAL_SESSION_STORED = "session_stored"
JOURNAL_SESSION_DISCARDED = "session_discarded"
# Session of a vehicle without the wallbox.
JOURNAL_VEHICLE_SESSION_DEFERRED = "vehicle_session_deferred"
JOURNAL_VEHICLE_SESSION_SUPPRESSED = "vehicle_session_suppressed"
JOURNAL_VEHICLE_SESSION_DISCARDED = "vehicle_session_discarded"
JOURNAL_VEHICLE_SESSION_STARTED = "vehicle_session_started"
JOURNAL_VEHICLE_SESSION_ENDED = "vehicle_session_ended"
# Identification.
JOURNAL_IDENTIFICATION_DECIDED = "identification_decided"
JOURNAL_IDENTIFICATION_LATE = "identification_late"
JOURNAL_IDENTIFICATION_CONFLICT = "identification_conflict"
JOURNAL_LOCATION_CONFLICT = "location_conflict"
# Reading the identification from the device.
JOURNAL_READ_SEQUENCE_STARTED = "read_sequence_started"
JOURNAL_READ_SEQUENCE_ENDED = "read_sequence_ended"
JOURNAL_READ = "read"
# Sources.
JOURNAL_SOURCE_CLASS_CHANGED = "source_class_changed"
JOURNAL_SOURCE_NEUTRAL_VALUE = "source_neutral_value"
JOURNAL_SOURCE_UNMAPPED_VALUE = "source_unmapped_value"
JOURNAL_SOURCE_UNAVAILABLE = "source_unavailable"
JOURNAL_SOURCE_AVAILABLE = "source_available"
JOURNAL_SOURCE_UNIT_CHANGED = "source_unit_changed"
JOURNAL_SOURCE_REMOVED = "source_removed"
# Counters.
JOURNAL_COUNTER_SWITCHED = "counter_switched"
JOURNAL_COUNTER_RESET = "counter_reset"
JOURNAL_COUNTER_STEP_REJECTED = "counter_step_rejected"
# Charging errors.
JOURNAL_CHARGE_ERROR_REPORTED = "charge_error_reported"
JOURNAL_CHARGE_ERROR_ENDED = "charge_error_ended"
# Notifications.
JOURNAL_NOTIFICATION_PERSISTENT = "notification_persistent"
JOURNAL_NOTIFICATION_SENT = "notification_sent"
# Administration.
JOURNAL_ADMIN_ACTION = "admin_action"
# Repair issues.
JOURNAL_REPAIR_ISSUE_CREATED = "repair_issue_created"
JOURNAL_REPAIR_ISSUE_DELETED = "repair_issue_deleted"

# Why a session ended.
END_REASON_UNPLUGGED = "unplugged"
END_REASON_DISCONNECTED = "disconnected"
END_REASON_NOT_CONNECTED = "not_connected"
END_REASON_TIMEOUT = "timeout"
# Why an ended session was not stored.
DISCARD_REASON_NO_CONTENT = "no_content"
# Why a vehicle that reports charging does not begin a session of its own.
SUPPRESS_REASON_WALLBOX_VEHICLE = "wallbox_session_vehicle"
SUPPRESS_REASON_CAR_AT_WALLBOX = "car_at_wallbox"
SUPPRESS_REASON_AFTER_WALLBOX_SESSION = "after_wallbox_session"
# Outcome of one read of the identification from the device.
READ_RESULT_VALID = "valid"
READ_RESULT_ZERO = "zero"
READ_RESULT_INVALID = "invalid_value"
READ_RESULT_NO_ANSWER = "no_answer"
# How a sequence of reads ended.
SEQUENCE_END_VALUE = "value"
SEQUENCE_END_EXHAUSTED = "exhausted"
SEQUENCE_END_STOPPED = "stopped"
# Outcome of sending a notification to a target.
NOTIFY_RESULT_SENT = "sent"
NOTIFY_RESULT_FAILED = "failed"
NOTIFY_RESULT_TARGET_MISSING = "target_missing"
# Occasions of a notification.
NOTIFY_OCCASION_SESSION_START = "session_start"
NOTIFY_OCCASION_SESSION_END = "session_end"
NOTIFY_OCCASION_EXTERNAL_START = "external_start"
NOTIFY_OCCASION_EXTERNAL_END = "external_end"
NOTIFY_OCCASION_STALE = "stale"
NOTIFY_OCCASION_ERROR = "error"
NOTIFY_OCCASION_FOLLOWUP = "followup"

# A raw value with no meaning for a given role. Leaves the last
# valid class of that role unchanged; distinct from a value missing from the
# mapping entirely, which is unresolved and repair-worthy.
MAPPING_CLASS_NEUTRAL = "neutral"

# Only this mapping file format is understood.
MAPPING_FORMAT_VERSION = 1

# What a mapping file's register entry may say. Anything else is rejected when
# the file is loaded.
MODBUS_FUNCTION_READ_HOLDING_REGISTERS = 3
MODBUS_MAX_REGISTER_ADDRESS = 65535
MODBUS_MAX_REGISTER_COUNT = 2
REGISTER_DECODE_UINT32_BIG_ENDIAN = "uint32_big_endian_word_order"
REGISTER_DECODES = (REGISTER_DECODE_UINT32_BIG_ENDIAN,)
REGISTER_FORMAT_HEX_UPPER_8 = "hex_upper_8"
REGISTER_FORMATS = (REGISTER_FORMAT_HEX_UPPER_8,)
# Roles a mapping file may feed from a register instead of an entity.
REGISTER_ROLES = ("identification",)

# Reading a role from the device happens in at most two sequences per session.
# The first starts this long after the session began, the second with the
# first charging phase. A sequence reads at the given interval, at most the
# given number of times, and stops with the first valid value.
DIRECT_READ_FIRST_DELAY_S = 10
DIRECT_READ_INTERVAL_S = 5
DIRECT_READ_MAX_READS = 10
# Bound for connecting and for the reply of one read.
DIRECT_READ_TIMEOUT_S = 3

# How a completed read of the identification failed.
READ_FAILURE_UNREACHABLE = "unreachable"
READ_FAILURE_INVALID_VALUE = "invalid_value"

# Where the reading of the identification stands, as shown on the live card.
READ_STATE_READING = "reading"
READ_STATE_WAITING = "waiting"
READ_STATE_READ = "read"
READ_STATE_UNREADABLE = "unreadable"

# What created the candidate of a session: the connector reporting a vehicle,
# or, without a connector report, the power passing the threshold.
CANDIDATE_TRIGGER_PLUG = "plug"
CANDIDATE_TRIGGER_POWER = "power"

# How the plug state of the wallbox is reported on the live card.
PLUG_REPORT_UNAVAILABLE = "unavailable"

# Why the live card has no expected charge end: the vehicle reports none while it does not charge.
CHARGE_END_MISSING_NO_POWER = "no_power"

# Selectable in the vehicle device-choice step in place of a mapping id, for a
# vehicle with no connected online integration. Never stored: resolves
# to mapping_id = None.
NO_VEHICLE_INTEGRATION = "none"

# Wallbox entity roles.
ROLE_CHARGE_POWER = "charge_power"
ROLE_ENERGY_TOTAL = "energy_total"
ROLE_ENERGY_SESSION = "energy_session"
ROLE_PLUG_STATE = "plug_state"
ROLE_IDENTIFICATION = "identification"
ROLE_ERROR = "error"

# Vehicle entity roles.
ROLE_SOC = "soc"
ROLE_SOC_TARGET = "soc_target"
ROLE_ODOMETER = "odometer"
ROLE_CHARGE_STATE = "charge_state"
ROLE_CHARGE_TYPE = "charge_type"
ROLE_LOCATION = "location"
ROLE_CHARGE_END = "charge_end"
ROLE_RANGE = "range"

# Hub entity roles.
ROLE_GRID_POWER = "grid_power"
ROLE_GRID_IMPORT = "grid_import"
ROLE_GRID_EXPORT = "grid_export"
ROLE_PRICE_GRID = "price_grid"
ROLE_PRICE_FEED_IN = "price_feed_in"

# Recognized units, normalized to the given canonical unit. No other
# unit is accepted; an unrecognized unit is treated as unresolvable rather
# than guessed at.
POWER_UNIT_FACTORS_TO_KW = {"kW": 1.0, "W": 0.001, "MW": 1000.0}
ENERGY_UNIT_FACTORS_TO_KWH = {"kWh": 1.0, "Wh": 0.001, "MWh": 1000.0}
DISTANCE_UNIT_FACTORS_TO_KM = {"km": 1.0, "m": 0.001, "mi": 1.609344}

SERVICE_DELETE_ALL_DATA = "delete_all_data"
SERVICE_RETRY_ADDRESS = "retry_address"
SERVICE_UPDATE_SESSION = "update_session"
SERVICE_DELETE_SESSION = "delete_session"
SERVICE_CREATE_SESSION = "create_session"
SERVICE_CLOSE_FOLLOWUP = "close_followup"
SERVICE_RESOLVE_FLAG = "resolve_flag"
SERVICE_CORRECT_VEHICLE = "correct_vehicle"
SERVICE_MERGE_SESSIONS = "merge_sessions"
ATTR_CONFIRM_OVERLAP = "confirm_overlap"
ATTR_CONFIRM = "confirm"
ATTR_SESSION_ID = "id"
ATTR_SESSION_IDS = "session_ids"
ATTR_ODOMETER_KM = "odometer_km"
ATTR_VEHICLE_ID = "vehicle_id"

# Merging stored sessions. The odometer readings of the selection may
# differ by at most this much, largest minus smallest.
MERGE_MAX_ODOMETER_DEVIATION_KM = 1.0
# Entry added to modified_fields of a merged session.
MERGE_MARKER = "merged"
# Stable keys of the conditions a selection can violate, in reporting order.
MERGE_VIOLATION_TOO_FEW_SESSIONS = "too_few_sessions"
MERGE_VIOLATION_ODOMETER_MISSING = "odometer_missing"
MERGE_VIOLATION_ODOMETER_DEVIATION = "odometer_deviation"
MERGE_VIOLATION_VEHICLE = "vehicle_differs"
MERGE_VIOLATION_LOCATION = "location_differs"
MERGE_VIOLATION_CHARGE_TYPE = "charge_type_differs"
MERGE_VIOLATION_CARD = "card_differs"
MERGE_VIOLATION_ADDRESS = "address_differs"
MERGE_VIOLATION_YEAR = "year_differs"
MERGE_VIOLATIONS = (
    MERGE_VIOLATION_TOO_FEW_SESSIONS,
    MERGE_VIOLATION_ODOMETER_MISSING,
    MERGE_VIOLATION_ODOMETER_DEVIATION,
    MERGE_VIOLATION_VEHICLE,
    MERGE_VIOLATION_LOCATION,
    MERGE_VIOLATION_CHARGE_TYPE,
    MERGE_VIOLATION_CARD,
    MERGE_VIOLATION_ADDRESS,
    MERGE_VIOLATION_YEAR,
)

# Fields update_session may change. vehicle_id runs exclusively
# through correct_vehicle; location, plug_start, wallbox_id and every
# measured or derived energy field are never accepted here.
# location_conflict only accepts false, which removes the mark.
UPDATE_SESSION_FIELDS = (
    "soc_start",
    "soc_end",
    "odometer_km",
    "energy_billed_kwh",
    "cost",
    "charge_type",
    "address",
    "note",
    "provider",
    "plug_end",
    "location_conflict",
    "estimate_confirmed",
)

# Live subscription block kinds. The wallbox block is always
# first, the vehicle-driven blocks of running external sessions follow.
LIVE_BLOCK_WALLBOX = "wallbox"
LIVE_BLOCK_EXTERNAL = "external"

# Frontend. The bundle holds the panel and all dashboard cards; it is served
# from a path of its own so it never collides with the panel's route.
PANEL_URL_PATH = "ev_charging"
PANEL_WEBCOMPONENT = "ev-charging-panel"
PANEL_ICON = "mdi:ev-station"
FRONTEND_BUNDLE_FILENAME = "ev-charging.js"
FRONTEND_STATIC_URL_PATH = "/ev_charging_static/ev-charging.js"

# sessions/list without a year returns this many of the newest sessions.
DEFAULT_RECENT_LIMIT = 10
MAX_LIST_LIMIT = 500

# WebSocket command for the live card.
WS_LIVE_SUBSCRIBE = "ev_charging/live/subscribe"

# Export and import of the configuration and the sessions.
TRANSFER_FORMAT = "ev_charging_export"
TRANSFER_SCHEMA_VERSION = 2
# The file travels in one WebSocket message, which the server closes the
# connection on above 4 MiB. The file stays below that, with room for the
# message around it. A larger export is refused, a larger file is not read.
TRANSFER_MAX_BYTES = 3_500_000
WS_TRANSFER_STATUS = "ev_charging/transfer/status"
WS_TRANSFER_EXPORT = "ev_charging/transfer/export"
WS_TRANSFER_IMPORT = "ev_charging/transfer/import"
# Stable keys of the reasons an export or import is refused.
TRANSFER_ERROR_DISABLED = "transfer_disabled"
TRANSFER_ERROR_NOT_LOADED = "transfer_not_loaded"
TRANSFER_ERROR_TOO_LARGE = "transfer_too_large"
TRANSFER_ERROR_INVALID_FORMAT = "transfer_invalid_format"
TRANSFER_ERROR_NEWER_SCHEMA = "transfer_newer_schema"
TRANSFER_ERROR_INVALID_CONTENT = "transfer_invalid_content"
TRANSFER_ERROR_DUPLICATE_ID = "transfer_duplicate_id"
TRANSFER_ERROR_SESSION_RUNNING = "transfer_session_running"
TRANSFER_ERROR_FAILED = "transfer_failed"

# Repair issue translation keys.
ISSUE_ROLE_ENTITY_REMOVED = "role_entity_removed"
ISSUE_ROLE_UNIT_CHANGED = "role_unit_changed"
ISSUE_UNKNOWN_MAPPING_VALUE = "unknown_mapping_value"
ISSUE_MAPPING_SOURCE_BELOW_MIN_VERSION = "mapping_source_below_min_version"
ISSUE_UNKNOWN_CARD = "unknown_card"
ISSUE_COUNTER_SWITCHED = "energy_counter_switched"
ISSUE_DIRECT_READ_UNREACHABLE = "direct_read_unreachable"
ISSUE_DIRECT_READ_INVALID_VALUE = "direct_read_invalid_value"
ISSUE_NOTIFY_TARGET_MISSING = "notify_target_missing"
