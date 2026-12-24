package com.ecms_web_application.OC01.entity.chat;

import com.ecms_web_application.OC01.entity.enums.*;
import org.hibernate.engine.spi.SharedSessionContractImplementor;
import org.hibernate.usertype.UserType;

import java.io.Serializable;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.util.Objects;

public final class ChatPgEnumTypes {

    private ChatPgEnumTypes() {
    }

    public abstract static class AbstractPgEnumType<E extends Enum<E>> implements UserType<E> {
        private final Class<E> enumClass;

        protected AbstractPgEnumType(Class<E> enumClass) {
            this.enumClass = enumClass;
        }

        @Override
        public int getSqlType() {
            return Types.OTHER;
        }

        @Override
        public Class<E> returnedClass() {
            return enumClass;
        }

        @Override
        public boolean equals(E x, E y) {
            return Objects.equals(x, y);
        }

        @Override
        public int hashCode(E x) {
            return Objects.hashCode(x);
        }

        @Override
        public E nullSafeGet(ResultSet rs, int position, SharedSessionContractImplementor session, Object owner)
                throws SQLException {
            String value = rs.getString(position);
            if (rs.wasNull() || value == null) {
                return null;
            }
            return Enum.valueOf(enumClass, value);
        }

        @Override
        public void nullSafeSet(PreparedStatement st, E value, int index, SharedSessionContractImplementor session)
                throws SQLException {
            if (value == null) {
                st.setNull(index, Types.OTHER);
            } else {
                st.setObject(index, value.name(), Types.OTHER);
            }
        }

        @Override
        public E deepCopy(E value) {
            return value;
        }

        @Override
        public boolean isMutable() {
            return false;
        }

        @Override
        public Serializable disassemble(E value) {
            return value;
        }

        @Override
        @SuppressWarnings("unchecked")
        public E assemble(Serializable cached, Object owner) {
            return (E) cached;
        }
    }

    public static class ConversationTypePg extends AbstractPgEnumType<ConversationType> {
        public ConversationTypePg() {
            super(ConversationType.class);
        }
    }

    public static class MessagePermissionPg extends AbstractPgEnumType<MessagePermission> {
        public MessagePermissionPg() {
            super(MessagePermission.class);
        }
    }

    public static class MessageTypePg extends AbstractPgEnumType<MessageType> {
        public MessageTypePg() {
            super(MessageType.class);
        }
    }

    public static class ParticipantRolePg extends AbstractPgEnumType<ParticipantRole> {
        public ParticipantRolePg() {
            super(ParticipantRole.class);
        }
    }

    public static class ChatStatusPg extends AbstractPgEnumType<ChatStatus> {
        public ChatStatusPg() {
            super(ChatStatus.class);
        }
    }
}